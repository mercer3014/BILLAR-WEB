import { Injectable } from '@nestjs/common';
import type {
  CrearVentaMostrador,
  FilaVentaMostrador,
  ListaVentasMostrador,
  ListarVentasMostrador,
} from '@taco/shared';
import { NoEncontrado } from '../errors/error-negocio.js';
import { SalonModel } from '../models/salon.model.js';
import { VentasModel, type VentaListadoFila } from '../models/ventas.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { calcularFinJornadaOperativa } from './salon.service.js';
import { CuentasService } from './cuentas.service.js';

/** CAPA SERVICE: ventas de mostrador. */
@Injectable()
export class VentasService {
  constructor(
    private readonly ventas: VentasModel,
    private readonly salon: SalonModel,
    private readonly cuentas: CuentasService,
  ) {}

  crear(ctx: ContextoSolicitud, d: CrearVentaMostrador, clave: string | undefined, ahora: Date = new Date()) {
    return this.cuentas.crearVentaMostrador(ctx, d, clave, ahora);
  }

  async listar(ctx: ContextoSolicitud, q: ListarVentasMostrador, ahora: Date = new Date()): Promise<ListaVentasMostrador> {
    const sucursal = await this.salon.buscarSucursal(ctx.sucursalId);
    if (!sucursal) throw new NoEncontrado('La sucursal');

    let desde: Date;
    let hasta: Date;
    if (q.desde && q.hasta) {
      desde = new Date(q.desde);
      hasta = new Date(q.hasta);
    } else if (q.desde) {
      desde = new Date(q.desde);
      hasta = calcularFinJornadaOperativa(desde, sucursal.zona_horaria, sucursal.hora_corte_jornada);
    } else {
      const jornada = await this.ventas.jornadaAbierta(ctx.sucursalId);
      if (jornada) {
        desde = new Date(jornada.fecha_operativa);
        desde.setUTCHours(0, 0, 0, 0);
        hasta = calcularFinJornadaOperativa(ahora, sucursal.zona_horaria, sucursal.hora_corte_jornada);
      } else {
        hasta = calcularFinJornadaOperativa(ahora, sucursal.zona_horaria, sucursal.hora_corte_jornada);
        const msDia = 24 * 60 * 60 * 1000;
        desde = new Date(hasta.getTime() - msDia);
      }
    }

    const { filas, total } = await this.ventas.listar({
      sucursalId: ctx.sucursalId,
      desde,
      hasta,
      estado: q.estado,
      pagina: q.pagina,
      porPagina: q.porPagina,
    });

    return {
      datos: filas.map(aFilaVenta),
      total,
      pagina: q.pagina,
      porPagina: q.porPagina,
    };
  }
}

function aFilaVenta(c: VentaListadoFila): FilaVentaMostrador {
  const metodos = [...new Set(c.pagos.map((p) => p.metodo_pago.nombre))];
  const quienCobro = c.pagos.find((p) => p.registrado_por)?.registrado_por;
  const cajero = nombreUsuario(quienCobro) ?? nombreUsuario(c.abierta_por);
  const resumen = c.items
    .map((i) => `${Number(i.cantidad)}× ${i.descripcion}`)
    .join(', ')
    .slice(0, 200);
  return {
    id: c.id,
    numero: c.numero,
    hora: c.abierta_en.toISOString(),
    itemsResumen: resumen || '—',
    total: Number(c.total),
    estado: c.estado,
    metodosPago: metodos,
    cajero,
    cliente: c.cliente?.nombre ?? null,
    cuentaOrigenNumero: c.cuenta_origen?.numero ?? null,
  };
}

function nombreUsuario(
  u: { persona: { nombres: string; apellidos: string | null } } | null | undefined,
): string | null {
  if (!u) return null;
  const nombre = [u.persona.nombres, u.persona.apellidos].filter(Boolean).join(' ').trim();
  return nombre || null;
}