import { HttpStatus, Injectable } from '@nestjs/common';
import {
  armarAlertas,
  calcularCobroTiempo,
  esDuenoDeSucursales,
  filtrarAlertas,
  ocupacionPct,
  resumirVentasMismaHora,
  ventanasMismaHora,
  type Alerta,
  type ConsultaAlertas,
  type ConsultaPanel,
  type HechoPartida,
  type HechosAlertas,
  type ItemEnVentana,
  type ListaAlertas,
  type PagoEnVentana,
  type PanelDueno,
  type ResumenSalon,
} from '@taco/shared';
import { ErrorNegocio } from '../errors/error-negocio.js';
import type { MovimientoFila, PagoTurnoFila } from '../models/caja.model.js';
import {
  AlertasModel,
  type CierreFila,
  type SucursalMeta,
  type TurnoAbiertoFila,
} from '../models/alertas.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { calcularEfectivo, puede } from './caja.service.js';
import { PagosService } from './pagos.service.js';
import { ProductosService } from './productos.service.js';
import { ReservasService } from './reservas.service.js';
import { SalonService } from './salon.service.js';

interface FotoSucursal {
  meta: SucursalMeta;
  resumen: ResumenSalon;
  partidas: HechoPartida[];
  pagosPendientes: HechosAlertas['pagosPendientes'];
  reservas: HechosAlertas['reservas'];
  stock: number;
}

/**
 * CAPA SERVICE: alertas de plata quieta y el panel del dueño.
 * Reúne salón, reservas, pagos por verificar y stock; la caja aporta el efectivo esperado.
 */
@Injectable()
export class AlertasService {
  constructor(
    private readonly salon: SalonService,
    private readonly pagos: PagosService,
    private readonly productos: ProductosService,
    private readonly reservas: ReservasService,
    private readonly datos: AlertasModel,
  ) {}

  async listar(ctx: ContextoSolicitud, q: ConsultaAlertas, ahora: Date = new Date()): Promise<ListaAlertas> {
    const metas = await this.resolver(ctx, q.todas === '1' || q.sucursalId === 'todas', q.sucursalId);
    const ids = metas.map((m) => m.id);
    const [fotos, turnos, cuentas] = await Promise.all([
      this.fotografiar(ctx, metas, ahora),
      this.datos.turnosAbiertos(ids),
      this.datos.cuentasSinMesa(ids),
    ]);
    const hechos = this.hechosDe(fotos, turnos, cuentas);
    const alertas = filtrarAlertas(
      armarAlertas(hechos, ahora, { mostrarSucursal: metas.length > 1 }),
      ctx.permisos,
      ctx.esPropietario,
    );
    return { actualizadoEn: ahora.toISOString(), alertas };
  }

  async panel(ctx: ContextoSolicitud, q: ConsultaPanel, ahora: Date = new Date()): Promise<PanelDueno> {
    const metas = await this.resolver(ctx, q.sucursalId === 'todas', q.sucursalId);
    const ids = metas.map((m) => m.id);
    const zona = metas.find((m) => m.id === ctx.sucursalId)?.zonaHoraria ?? metas[0]?.zonaHoraria ?? 'America/La_Paz';
    const ventanas = ventanasMismaHora(ahora, zona);

    const [fotos, turnos, cierre, cuentas, pagos] = await Promise.all([
      this.fotografiar(ctx, metas, ahora),
      this.datos.turnosAbiertos(ids),
      this.datos.ultimoCierre(ids),
      this.datos.cuentasSinMesa(ids),
      this.datos.pagosEntre(ids, ventanas.inicioAyer, ventanas.finHoy),
    ]);

    const hechos = this.hechosDe(fotos, turnos, cuentas);
    const alertas = filtrarAlertas(
      armarAlertas(hechos, ahora, { mostrarSucursal: metas.length > 1 }),
      ctx.permisos,
      ctx.esPropietario,
    );

    const pagosVentana: PagoEnVentana[] = pagos.map((p) => ({
      cuentaId: p.cuentaId,
      sucursalId: p.sucursalId,
      fecha: p.fecha.toISOString(),
      monto: Number(p.monto),
      estado: p.estado,
    }));
    const items = await this.itemsDe(ids, pagosVentana);
    const ventas = resumirVentasMismaHora(pagosVentana, items, ahora, zona);
    const verEsperado = puede(ctx, 'caja.ver_esperado');
    const ocupacionPorSucursal = new Map(fotos.map((f) => [f.meta.id, f.resumen.metricas]));
    const alertasPorSucursal = contarPorSucursal(alertas);

    let mesasEnUso = 0;
    let mesasTotal = 0;
    let porCobrar = 0;
    for (const f of fotos) {
      mesasEnUso += f.resumen.metricas.mesasEnUso;
      mesasTotal += f.resumen.metricas.mesasActivas;
      porCobrar += f.resumen.metricas.porCobrar;
    }

    const alcanceTodas = q.sucursalId === 'todas';
    return {
      actualizadoEn: ahora.toISOString(),
      sucursalId: alcanceTodas ? 'todas' : (metas[0]?.id ?? ctx.sucursalId),
      sucursales: metas.map((m) => ({ id: m.id, nombre: m.nombre })),
      ahora: {
        mesasEnUso,
        mesasTotal,
        ocupacionPct: ocupacionPct(mesasEnUso, mesasTotal),
        porCobrar: redondear(porCobrar),
      },
      hoy: {
        ventasHoy: ventas.ventasHoy,
        ventasAyerMismaHora: ventas.ventasAyerMismaHora,
        variacionPct: ventas.variacionPct,
        direccion: ventas.direccion,
        ticketPromedio: ventas.ticketPromedio,
        tiempo: ventas.tiempo,
        consumo: ventas.consumo,
      },
      cajas: {
        abiertas: turnos.map((t) => ({
          turnoId: t.id,
          sucursalId: t.sucursalId,
          sucursalNombre: t.sucursalNombre,
          caja: t.caja,
          cajero: t.cajero,
          abiertoEn: t.abiertoEn.toISOString(),
          efectivoEsperado: verEsperado ? Number(efectivoDe(t).esperado) : null,
        })),
        ultimoCierre: aCierre(cierre),
      },
      alertas,
      porSucursal: alcanceTodas
        ? metas.map((m) => {
            const metricas = ocupacionPorSucursal.get(m.id);
            const ventasSucursal = ventas.porSucursal.find((s) => s.sucursalId === m.id);
            return {
              sucursalId: m.id,
              nombre: m.nombre,
              ventasHoy: ventasSucursal?.ventasHoy ?? 0,
              ocupacionPct: ocupacionPct(metricas?.mesasEnUso ?? 0, metricas?.mesasActivas ?? 0),
              alertas: alertasPorSucursal.get(m.id) ?? 0,
            };
          })
        : null,
    };
  }

  /**
   * Sucursal de la sesión, una sucursal de la organización o todas.
   * El id lo elige el servicio: un id ajeno sin alcance de dueño se rechaza.
   */
  private async resolver(ctx: ContextoSolicitud, todas: boolean, sucursalId?: string): Promise<SucursalMeta[]> {
    const pedida = sucursalId && sucursalId !== 'todas' ? sucursalId : undefined;
    const pideAjena = pedida != null && pedida !== ctx.sucursalId;
    if ((todas || pideAjena) && !esDuenoDeSucursales(ctx.permisos, ctx.esPropietario)) {
      throw new ErrorNegocio(
        'SIN_PERMISO',
        'Solo el dueño puede ver otras sucursales.',
        HttpStatus.FORBIDDEN,
      );
    }

    if (todas) {
      const ids = await this.datos.idsSucursalesOrganizacion(ctx.organizacionId);
      return this.datos.metaSucursales(ids);
    }

    if (pideAjena && pedida) {
      const s = await this.datos.exigirSucursalOrganizacion(ctx.organizacionId, pedida);
      return this.datos.metaSucursales([s.id]);
    }

    return this.datos.metaSucursales([ctx.sucursalId]);
  }

  private async fotografiar(ctx: ContextoSolicitud, metas: SucursalMeta[], ahora: Date): Promise<FotoSucursal[]> {
    return Promise.all(metas.map((meta) => this.fotoDe(ctx, meta, ahora)));
  }

  private async fotoDe(ctx: ContextoSolicitud, meta: SucursalMeta, ahora: Date): Promise<FotoSucursal> {
    const local: ContextoSolicitud = { ...ctx, sucursalId: meta.id };
    const [resumen, pendientes, stock, agenda] = await Promise.all([
      this.salon.obtenerResumen(local, ahora),
      this.pagos.pendientes(local),
      this.productos.listarAlertas(local),
      this.reservas.listar(local, {}, ahora),
    ]);
    return {
      meta,
      resumen,
      partidas: partidasDe(resumen, ahora),
      pagosPendientes: pendientes.map((p) => ({
        sucursalId: meta.id,
        sucursalNombre: meta.nombre,
        pagoId: p.id,
        monto: p.monto,
        metodo: p.metodo,
        fecha: p.fecha,
        cuentaNumero: p.cuentaNumero,
      })),
      reservas: agenda.reservas.map((r) => ({
        sucursalId: meta.id,
        sucursalNombre: meta.nombre,
        reservaId: r.id,
        mesaNombre: r.mesa.nombre,
        contacto: r.nombreContacto,
        iniciaEn: r.iniciaEn,
        estado: r.estado,
      })),
      stock: stock.length,
    };
  }

  private hechosDe(fotos: FotoSucursal[], turnos: TurnoAbiertoFila[], cuentas: Awaited<ReturnType<AlertasModel['cuentasSinMesa']>>): HechosAlertas {
    return {
      partidas: fotos.flatMap((f) => f.partidas),
      cuentasSinMesa: cuentas.map((c) => ({
        sucursalId: c.sucursalId,
        sucursalNombre: c.sucursalNombre,
        cuentaId: c.id,
        numero: c.numero,
        abiertaEn: c.abiertaEn.toISOString(),
        saldo: Number(c.saldo),
        esDivision: c.esDivision,
      })),
      reservas: fotos.flatMap((f) => f.reservas),
      pagosPendientes: fotos.flatMap((f) => f.pagosPendientes),
      turnosAbiertos: turnos.map((t) => ({
        sucursalId: t.sucursalId,
        sucursalNombre: t.sucursalNombre,
        turnoId: t.id,
        caja: t.caja,
        cajero: t.cajero,
        abiertoEn: t.abiertoEn.toISOString(),
      })),
      stockBajo: fotos.map((f) => ({
        sucursalId: f.meta.id,
        sucursalNombre: f.meta.nombre,
        cantidad: f.stock,
      })),
    };
  }

  private async itemsDe(sucursalIds: string[], pagos: PagoEnVentana[]): Promise<ItemEnVentana[]> {
    const cuentas = [...new Set(pagos.filter((p) => p.estado === 'CONFIRMADO').map((p) => p.cuentaId))];
    const filas = await this.datos.itemsDeCuentas(sucursalIds, cuentas);
    return filas.map((f) => ({
      cuentaId: f.cuentaId,
      sucursalId: f.sucursalId,
      tipo: f.tipo === 'TIEMPO' || f.tipo === 'PRODUCTO' ? f.tipo : 'SERVICIO',
      subtotal: Number(f.subtotal),
    }));
  }
}

function partidasDe(resumen: ResumenSalon, ahora: Date): HechoPartida[] {
  const hechos: HechoPartida[] = [];
  for (const mesa of resumen.mesas) {
    const partida = mesa.partida;
    if (!partida) continue;
    if (mesa.estado !== 'OCUPADA' && mesa.estado !== 'EXCEDIDA' && mesa.estado !== 'PAUSADA') continue;
    const calculo = calcularCobroTiempo({
      inicio: new Date(partida.iniciaEn),
      fin: ahora,
      pausas: partida.pausas.map((p) => ({ inicio: new Date(p.inicio), fin: p.fin ? new Date(p.fin) : null })),
      modalidad: partida.modalidad,
      minutosContratados: partida.minutosContratados,
      tarifa: partida.tarifaAplicada,
    });
    hechos.push({
      sucursalId: resumen.sucursal.id,
      sucursalNombre: resumen.sucursal.nombre,
      mesaId: mesa.id,
      mesaNombre: mesa.nombre,
      modalidad: partida.modalidad,
      minutosExcedidos: calculo.minutosExcedidos,
      minutosJugados: calculo.minutosJugados,
      consumo: partida.consumo,
      cantidadPausas: partida.pausas.length,
      enJuego: mesa.estado === 'OCUPADA' || mesa.estado === 'EXCEDIDA',
      monto: calculo.monto,
      iniciaEn: partida.iniciaEn,
    });
  }
  return hechos;
}

function efectivoDe(turno: TurnoAbiertoFila) {
  const pagos = turno.pagos.map(
    (p, i): PagoTurnoFila =>
      ({
        id: `p-${i}`,
        cuenta_id: '',
        monto: p.monto,
        estado: p.estado,
        referencia: null,
        fecha: turno.abiertoEn,
        metodo_pago: { codigo: p.afectaEfectivo ? 'EFECTIVO' : 'OTRO', nombre: '', afecta_efectivo: p.afectaEfectivo, orden: 0 },
        cuenta: { numero: 0, mesa: null },
      }) as PagoTurnoFila,
  );
  const movimientos = turno.movimientos
    .filter((m) => m.cajaId === turno.cajaId)
    .map(
      (m, i): MovimientoFila =>
        ({
          id: `m-${i}`,
          tipo: m.tipo,
          direccion: m.direccion,
          monto: m.monto,
          origen: m.origen,
          concepto: '',
          estado: m.estado,
          fecha: turno.abiertoEn,
          motivo: null,
          registrado_por: { persona: { nombres: '', apellidos: null } },
          autorizado_por: null,
        }) as MovimientoFila,
    );
  return calcularEfectivo(turno.fondoInicial, pagos, movimientos);
}

function aCierre(cierre: CierreFila | null): PanelDueno['cajas']['ultimoCierre'] {
  if (!cierre) return null;
  return {
    turnoId: cierre.id,
    sucursalId: cierre.sucursalId,
    sucursalNombre: cierre.sucursalNombre,
    caja: cierre.caja,
    cajero: cierre.cajero,
    cerradoEn: cierre.cerradoEn.toISOString(),
    diferencia: Number(cierre.diferencia),
  };
}

function contarPorSucursal(alertas: Alerta[]): Map<string, number> {
  const mapa = new Map<string, number>();
  for (const a of alertas) mapa.set(a.sucursalId, (mapa.get(a.sucursalId) ?? 0) + 1);
  return mapa;
}

function redondear(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}
