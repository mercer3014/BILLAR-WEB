import {
  HORAS_CAJA_ABIERTA,
  MINUTOS_CUENTA_SIN_MESA,
  MINUTOS_MESA_SIN_MOVIMIENTO,
  MINUTOS_PAGO_POR_VERIFICAR,
  MINUTOS_TIEMPO_VENCIDO_AVISO,
  MINUTOS_TIEMPO_VENCIDO_URGENTE,
  MINUTOS_TOLERANCIA_RESERVA,
  PERMISOS_VER_ALERTAS_CAJA,
  PERMISOS_VER_ALERTAS_OPERATIVAS,
  PERMISOS_VER_ALERTAS_STOCK,
} from '../constants/alertas.js';
import { tienePermiso, type CodigoPermiso } from '../constants/permisos.js';
import type { Alerta, HechosAlertas, TipoAlerta } from '../schemas/alertas.schema.js';

const OPERATIVAS = new Set<TipoAlerta>([
  'tiempo_vencido',
  'mesa_sin_movimiento',
  'cuenta_sin_mesa',
  'reserva_no_llego',
  'pago_por_verificar',
]);

const MS_MINUTO = 60_000;

export function minutosEntre(desdeIso: string, ahora: Date): number {
  const desde = Date.parse(desdeIso);
  if (Number.isNaN(desde)) return 0;
  return Math.floor((ahora.getTime() - desde) / MS_MINUTO);
}

function haceMinutos(ahora: Date, minutos: number): string {
  return new Date(ahora.getTime() - minutos * MS_MINUTO).toISOString();
}

function detalle(texto: string, sucursal: string, mostrarSucursal: boolean): string {
  return mostrarSucursal ? `${texto} · ${sucursal}` : texto;
}

function ordenar(alertas: Alerta[]): Alerta[] {
  return [...alertas].sort((a, b) => {
    if (a.gravedad !== b.gravedad) return a.gravedad === 'urgente' ? -1 : 1;
    if (a.desde !== b.desde) return a.desde < b.desde ? -1 : 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

/**
 * Lista calculada al momento. Si el hecho ya no cumple el umbral, la alerta no sale:
 * no hay estado guardado que haya que borrar.
 */
export function armarAlertas(
  hechos: HechosAlertas,
  ahora: Date,
  opciones?: { mostrarSucursal?: boolean },
): Alerta[] {
  const mostrar = opciones?.mostrarSucursal === true;
  const alertas: Alerta[] = [];

  for (const p of hechos.partidas) {
    const fija = p.modalidad === 'FIJO' || p.modalidad === 'PREPAGO';
    if (fija && p.minutosExcedidos > MINUTOS_TIEMPO_VENCIDO_AVISO) {
      const urgente = p.minutosExcedidos >= MINUTOS_TIEMPO_VENCIDO_URGENTE;
      alertas.push({
        id: `tiempo_vencido:${p.mesaId}`,
        tipo: 'tiempo_vencido',
        gravedad: urgente ? 'urgente' : 'aviso',
        titulo: 'Tiempo vencido',
        detalle: detalle(
          `${p.mesaNombre} lleva ${p.minutosExcedidos} min de más sin cobrar`,
          p.sucursalNombre,
          mostrar,
        ),
        desde: haceMinutos(ahora, p.minutosExcedidos),
        monto: p.monto,
        enlace: `/salon/${p.mesaId}`,
        sucursalId: p.sucursalId,
        sucursalNombre: p.sucursalNombre,
      });
    }

    if (
      p.enJuego &&
      p.cantidadPausas === 0 &&
      p.consumo === 0 &&
      p.minutosJugados > MINUTOS_MESA_SIN_MOVIMIENTO
    ) {
      alertas.push({
        id: `mesa_sin_movimiento:${p.mesaId}`,
        tipo: 'mesa_sin_movimiento',
        gravedad: 'aviso',
        titulo: 'Mesa sin movimiento',
        detalle: detalle(
          `${p.mesaNombre} lleva más de 3 h en juego sin consumo ni pausa`,
          p.sucursalNombre,
          mostrar,
        ),
        desde: p.iniciaEn,
        monto: p.monto,
        enlace: `/salon/${p.mesaId}`,
        sucursalId: p.sucursalId,
        sucursalNombre: p.sucursalNombre,
      });
    }
  }

  for (const c of hechos.cuentasSinMesa) {
    if (minutosEntre(c.abiertaEn, ahora) <= MINUTOS_CUENTA_SIN_MESA) continue;
    const origen = c.esDivision ? 'División sin mesa' : 'Venta de mostrador';
    alertas.push({
      id: `cuenta_sin_mesa:${c.cuentaId}`,
      tipo: 'cuenta_sin_mesa',
      gravedad: 'aviso',
      titulo: 'Por cobrar sin mesa',
      detalle: detalle(`${origen}, cuenta N.º ${c.numero}`, c.sucursalNombre, mostrar),
      desde: c.abiertaEn,
      monto: c.saldo,
      enlace: '/ventas',
      sucursalId: c.sucursalId,
      sucursalNombre: c.sucursalNombre,
    });
  }

  for (const r of hechos.reservas) {
    if (r.estado !== 'PENDIENTE' && r.estado !== 'CONFIRMADA') continue;
    const inicio = Date.parse(r.iniciaEn);
    if (Number.isNaN(inicio)) continue;
    const limite = inicio + MINUTOS_TOLERANCIA_RESERVA * MS_MINUTO;
    if (ahora.getTime() < limite) continue;
    alertas.push({
      id: `reserva_no_llego:${r.reservaId}`,
      tipo: 'reserva_no_llego',
      gravedad: 'aviso',
      titulo: 'Reserva sin llegar',
      detalle: detalle(`${r.contacto} no abrió ${r.mesaNombre}`, r.sucursalNombre, mostrar),
      desde: new Date(limite).toISOString(),
      monto: null,
      enlace: '/clientes',
      sucursalId: r.sucursalId,
      sucursalNombre: r.sucursalNombre,
    });
  }

  for (const p of hechos.pagosPendientes) {
    if (minutosEntre(p.fecha, ahora) <= MINUTOS_PAGO_POR_VERIFICAR) continue;
    alertas.push({
      id: `pago_por_verificar:${p.pagoId}`,
      tipo: 'pago_por_verificar',
      gravedad: 'urgente',
      titulo: 'Pago sin verificar',
      detalle: detalle(`${p.metodo} · cuenta N.º ${p.cuentaNumero}`, p.sucursalNombre, mostrar),
      desde: p.fecha,
      monto: p.monto,
      enlace: '/caja',
      sucursalId: p.sucursalId,
      sucursalNombre: p.sucursalNombre,
    });
  }

  const topeCaja = HORAS_CAJA_ABIERTA * 60;
  for (const t of hechos.turnosAbiertos) {
    if (minutosEntre(t.abiertoEn, ahora) <= topeCaja) continue;
    alertas.push({
      id: `caja_abierta:${t.turnoId}`,
      tipo: 'caja_abierta',
      gravedad: 'aviso',
      titulo: 'Caja abierta de más',
      detalle: detalle(`${t.caja} · ${t.cajero}`, t.sucursalNombre, mostrar),
      desde: t.abiertoEn,
      monto: null,
      enlace: '/caja',
      sucursalId: t.sucursalId,
      sucursalNombre: t.sucursalNombre,
    });
  }

  for (const s of hechos.stockBajo) {
    if (s.cantidad <= 0) continue;
    const productos = s.cantidad === 1 ? '1 producto' : `${s.cantidad} productos`;
    alertas.push({
      id: `stock_bajo:${s.sucursalId}`,
      tipo: 'stock_bajo',
      gravedad: 'aviso',
      titulo: 'Stock bajo',
      detalle: detalle(`${productos} en el mínimo o por debajo`, s.sucursalNombre, mostrar),
      desde: ahora.toISOString(),
      monto: null,
      enlace: '/inventario',
      sucursalId: s.sucursalId,
      sucursalNombre: s.sucursalNombre,
    });
  }

  return ordenar(alertas);
}

function permisosDelTipo(tipo: TipoAlerta): readonly CodigoPermiso[] {
  if (OPERATIVAS.has(tipo)) return PERMISOS_VER_ALERTAS_OPERATIVAS;
  if (tipo === 'stock_bajo') return PERMISOS_VER_ALERTAS_STOCK;
  return PERMISOS_VER_ALERTAS_CAJA;
}

/** El propietario ve todo. El resto, solo los tipos que su permiso cubre. */
export function filtrarAlertas(
  alertas: Alerta[],
  permisos: Record<string, string>,
  esPropietario?: boolean,
): Alerta[] {
  if (esPropietario) return alertas;
  return alertas.filter((a) => permisosDelTipo(a.tipo).some((codigo) => tienePermiso(permisos, codigo)));
}

export function esDuenoDeSucursales(permisos: Record<string, string>, esPropietario?: boolean): boolean {
  return esPropietario === true || (permisos['reportes.ver'] ?? '').toUpperCase() === 'TODAS';
}
