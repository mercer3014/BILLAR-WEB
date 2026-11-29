import { createHash } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import {
  EVENTOS_CAJA,
  EVENTOS_CLIENTES,
  METODOS_PAGO_NO_DISPONIBLES,
  type ActualizarCliente,
  type BuscarClientes,
  type ClienteDetalle,
  type CobrarFiado,
  type CrearCliente,
  type CuentaAfectadaFiado,
  type EstadoCuentaCliente,
  type PagoFiadoDetalle,
  type ResultadoCobroFiado,
} from '@taco/shared';
import { ErrorNegocio, NoEncontrado } from '../errors/error-negocio.js';
import { EventosGateway } from '../gateways/eventos.gateway.js';
import { Prisma } from '../generated/prisma/client.js';
import {
  ClientesModel,
  type ClienteFila,
  type OperacionesCliente,
} from '../models/clientes.model.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';
import { BitacoraService } from './bitacora.service.js';
import { esDuplicado, textoMonto } from './cuentas.service.js';

type DatosCobroFiado = Omit<CobrarFiado, 'claveIdempotencia'>;

/** CAPA SERVICE: clientes (CRUD, estado de cuenta y cobro de fiado parcial o total). */
@Injectable()
export class ClientesService {
  constructor(
    private readonly clientes: ClientesModel,
    private readonly bitacora: BitacoraService,
    private readonly tiempoReal: EventosGateway,
  ) {}

  async buscar(ctx: ContextoSolicitud, d: BuscarClientes): Promise<ClienteDetalle[]> {
    const filas = await this.clientes.buscar(ctx.sucursalId, d.buscar || undefined);
    return filas.map(aClienteDetalle);
  }

  async obtener(ctx: ContextoSolicitud, id: string): Promise<EstadoCuentaCliente> {
    const datos = await this.clientes.obtenerEstadoCuenta(ctx.sucursalId, id);
    if (!datos) throw new NoEncontrado('El cliente');

    const cliente = aClienteDetalle(datos.cliente);
    const saldoTotal = datos.cuentasPendientes.reduce(
      (suma, c) => suma.plus(c.saldo),
      new Prisma.Decimal(0),
    );
    const disponible = Prisma.Decimal.max(0, datos.cliente.limite_credito.minus(saldoTotal));

    return {
      cliente,
      saldoTotal: Number(saldoTotal),
      disponible: Number(disponible),
      cuentasPendientes: datos.cuentasPendientes.map((c) => ({
        id: c.id,
        numero: c.numero,
        mesa: c.mesa?.nombre ?? c.sesiones_mesa[0]?.mesa.nombre ?? null,
        abiertaEn: c.abierta_en.toISOString(),
        cerradaEn: c.cerrada_en?.toISOString() ?? null,
        total: Number(c.total),
        totalPagado: Number(c.total_pagado),
        saldo: Number(c.saldo),
        pagos: c.pagos.map((p) => ({
          id: p.id,
          cuentaId: c.id,
          cuentaNumero: c.numero,
          metodo: { codigo: p.metodo_pago.codigo, nombre: p.metodo_pago.nombre },
          monto: Number(p.monto),
          estado: p.estado,
          esCobroDeFiado: p.es_cobro_de_fiado,
          referencia: p.referencia,
          fecha: p.fecha.toISOString(),
        })),
      })),
      historial: datos.historial.map((c) => ({
        id: c.id,
        numero: c.numero,
        estado: c.estado,
        mesa: c.mesa?.nombre ?? c.sesiones_mesa[0]?.mesa.nombre ?? null,
        abiertaEn: c.abierta_en.toISOString(),
        cerradaEn: c.cerrada_en?.toISOString() ?? null,
        total: Number(c.total),
        totalPagado: Number(c.total_pagado),
        saldo: Number(c.saldo),
        items: c.items.map((i) => ({
          descripcion: i.descripcion,
          cantidad: Number(i.cantidad),
          subtotal: Number(i.subtotal),
        })),
      })),
    };
  }

  async crear(ctx: ContextoSolicitud, d: CrearCliente): Promise<ClienteDetalle> {
    let creado: ClienteFila;
    try {
      creado = await this.clientes.transaccion(ctx.sucursalId, (op) =>
        op.crearCliente({
          tipo: d.tipo,
          nombre: d.nombre,
          telefono: d.telefono ?? null,
          correo: d.correo ?? null,
          tipo_documento: d.numeroDocumento ? (d.tipoDocumento ?? null) : null,
          numero_documento: d.numeroDocumento ?? null,
          complemento: d.numeroDocumento ? (d.complemento ?? null) : null,
          razon_social: d.razonSocial ?? null,
          limite_credito: new Prisma.Decimal(d.limiteCredito.toFixed(2)),
          notas: d.notas ?? null,
        }),
      );
    } catch (error) {
      if (esDuplicado(error)) throw errorDocumentoDuplicado();
      throw error;
    }

    const detalle = aClienteDetalle(creado);
    await this.bitacora.registrar(ctx, {
      modulo: 'clientes',
      accion: 'crear',
      entidad: 'cliente',
      entidad_id: creado.id,
      descripcion: `Cliente ${creado.nombre}`,
      datos_despues: detalle as unknown as Prisma.InputJsonValue,
    });
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_CLIENTES.cambio, { clienteId: creado.id });
    return detalle;
  }

  async actualizar(ctx: ContextoSolicitud, id: string, d: ActualizarCliente): Promise<ClienteDetalle> {
    let resultado: { antes: ClienteDetalle; despues: ClienteDetalle };
    try {
      resultado = await this.clientes.transaccion(ctx.sucursalId, async (op) => {
        const actual = await op.bloquearCliente(id);
        if (!actual) throw new NoEncontrado('El cliente');

        const numeroDocumento =
          d.numeroDocumento !== undefined ? d.numeroDocumento : actual.numero_documento;
        const tipoDocumento =
          numeroDocumento === null
            ? null
            : d.tipoDocumento !== undefined
              ? d.tipoDocumento
              : actual.tipo_documento;
        const complemento =
          numeroDocumento === null
            ? null
            : d.complemento !== undefined
              ? d.complemento
              : actual.complemento;

        if (numeroDocumento && !tipoDocumento) {
          throw new ErrorNegocio(
            'DOCUMENTO_INCOMPLETO',
            'Elige el tipo de documento para el número indicado.',
            HttpStatus.BAD_REQUEST,
          );
        }
        if (complemento && !numeroDocumento) {
          throw new ErrorNegocio(
            'DOCUMENTO_INCOMPLETO',
            'Indica el número de documento para usar complemento.',
            HttpStatus.BAD_REQUEST,
          );
        }

        const actualizado = await op.actualizarCliente(id, {
          ...(d.tipo !== undefined ? { tipo: d.tipo } : {}),
          ...(d.nombre !== undefined ? { nombre: d.nombre } : {}),
          ...(d.telefono !== undefined ? { telefono: d.telefono } : {}),
          ...(d.correo !== undefined ? { correo: d.correo } : {}),
          ...(d.numeroDocumento !== undefined || d.tipoDocumento !== undefined || d.complemento !== undefined
            ? {
                tipo_documento: tipoDocumento,
                numero_documento: numeroDocumento,
                complemento,
              }
            : {}),
          ...(d.razonSocial !== undefined ? { razon_social: d.razonSocial } : {}),
          ...(d.limiteCredito !== undefined
            ? { limite_credito: new Prisma.Decimal(d.limiteCredito.toFixed(2)) }
            : {}),
          ...(d.notas !== undefined ? { notas: d.notas } : {}),
        });
        if (!actualizado) throw new NoEncontrado('El cliente');

        return { antes: aClienteDetalle(actual), despues: aClienteDetalle(actualizado) };
      });
    } catch (error) {
      if (esDuplicado(error)) throw errorDocumentoDuplicado();
      throw error;
    }

    await this.bitacora.registrar(ctx, {
      modulo: 'clientes',
      accion: 'editar',
      entidad: 'cliente',
      entidad_id: id,
      descripcion: `Cliente ${resultado.despues.nombre}`,
      datos_antes: resultado.antes as unknown as Prisma.InputJsonValue,
      datos_despues: resultado.despues as unknown as Prisma.InputJsonValue,
    });
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_CLIENTES.cambio, { clienteId: id });
    return resultado.despues;
  }

  /** Borrado lógico: si tiene saldo fiado pendiente, rechaza con 409. */
  async eliminar(ctx: ContextoSolicitud, id: string, ahora: Date = new Date()): Promise<void> {
    const antes = await this.clientes.transaccion(ctx.sucursalId, async (op) => {
      const cliente = await op.bloquearCliente(id);
      if (!cliente) throw new NoEncontrado('El cliente');

      const deuda = await op.deudaCliente(id);
      if (deuda.gt(0)) {
        throw new ErrorNegocio(
          'CLIENTE_CON_FIADO',
          `No se puede eliminar a ${cliente.nombre} porque tiene un saldo fiado pendiente de ${textoMonto(deuda)}.`,
          HttpStatus.CONFLICT,
        );
      }

      await op.eliminarCliente(id, ahora);
      return aClienteDetalle(cliente);
    });

    await this.bitacora.registrar(ctx, {
      modulo: 'clientes',
      accion: 'eliminar',
      entidad: 'cliente',
      entidad_id: id,
      descripcion: `Cliente eliminado: ${antes.nombre}`,
      datos_antes: antes as unknown as Prisma.InputJsonValue,
      datos_despues: { eliminadoEn: ahora.toISOString() },
    });
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_CLIENTES.cambio, { clienteId: id });
  }

  /**
   * Cobra total o parcialmente el fiado del cliente.
   * Registra pagos reales con `es_cobro_de_fiado = true` dentro del turno abierto (entran al arqueo).
   */
  async cobrarFiado(
    ctx: ContextoSolicitud,
    clienteId: string,
    d: DatosCobroFiado,
    clave: string,
    ahora: Date = new Date(),
  ): Promise<ResultadoCobroFiado> {
    const hash = huellaCobroFiado(clienteId, d);
    const previa = await this.respuestaPrevia(ctx, clave, hash);
    if (previa) return previa;

    let resultado: ResultadoCobroFiado;
    try {
      resultado = await this.clientes.transaccion(ctx.sucursalId, async (op) => {
        await op.reservarClave({
          clave,
          hash_solicitud: hash,
          ruta: `clientes/${clienteId}/cobrar-fiado`,
          codigo_estado: HttpStatus.OK,
          dispositivo_id: ctx.dispositivoId,
          creada_en: ahora,
        });
        const cobro = await this.registrarCobroFiado(op, ctx, clienteId, d, clave, ahora);
        await op.guardarRespuestaClave(clave, cobro as unknown as Prisma.InputJsonValue);
        return cobro;
      });
    } catch (error) {
      if (esDuplicado(error)) {
        const repetida = await this.respuestaPrevia(ctx, clave, hash);
        if (repetida) return repetida;
      }
      throw error;
    }

    await this.bitacora.registrar(ctx, {
      modulo: 'clientes',
      accion: 'cobrar_fiado',
      entidad: 'cliente',
      entidad_id: clienteId,
      descripcion: `Cobro de fiado · ${resultado.clienteNombre} · ${textoMonto(resultado.montoCobrado)}`,
      datos_antes: { saldo: resultado.saldoAnterior.toFixed(2) },
      datos_despues: resultado as unknown as Prisma.InputJsonValue,
    });
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_CAJA.cambio, {});
    this.tiempoReal.emitir(ctx.sucursalId, EVENTOS_CLIENTES.cambio, { clienteId });
    return resultado;
  }

  private async respuestaPrevia(
    ctx: ContextoSolicitud,
    clave: string,
    hash: string,
  ): Promise<ResultadoCobroFiado | null> {
    const fila = await this.clientes.buscarClave(ctx.sucursalId, clave);
    if (!fila) return null;
    if (fila.hash_solicitud !== hash || fila.respuesta == null) {
      throw new ErrorNegocio(
        'CLAVE_REUTILIZADA',
        'Esta clave de cobro ya se usó con otros datos. Revisa el estado de cuenta antes de reintentar.',
        HttpStatus.CONFLICT,
      );
    }
    return fila.respuesta as unknown as ResultadoCobroFiado;
  }

  private async registrarCobroFiado(
    op: OperacionesCliente,
    ctx: ContextoSolicitud,
    clienteId: string,
    d: DatosCobroFiado,
    clave: string,
    ahora: Date,
  ): Promise<ResultadoCobroFiado> {
    const cliente = await op.bloquearCliente(clienteId);
    if (!cliente) throw new NoEncontrado('El cliente');

    const turno = await exigirTurnoAbiertoCliente(op, ctx.usuarioId);
    const metodo = await op.metodoPago(ctx.organizacionId, d.metodoPagoId);
    if (!metodo) {
      throw new ErrorNegocio('METODO_PAGO_INVALIDO', 'El método de pago no está disponible.');
    }
    if (METODOS_PAGO_NO_DISPONIBLES.includes(metodo.codigo)) {
      throw new ErrorNegocio('METODO_PAGO_INVALIDO', `${metodo.nombre} no se puede usar para cobrar un fiado.`);
    }
    if (metodo.requiere_referencia && !d.referencia) {
      throw new ErrorNegocio(
        'FALTA_REFERENCIA',
        `Escribe la referencia del pago con ${metodo.nombre}.`,
        HttpStatus.BAD_REQUEST,
      );
    }

    const cuentas = await op.bloquearCuentasFiadas(clienteId, d.cuentaId);
    if (cuentas.length === 0) {
      throw new ErrorNegocio(
        'SIN_DEUDA_PENDIENTE',
        d.cuentaId
          ? 'La cuenta indicada no tiene saldo fiado pendiente para este cliente.'
          : `${cliente.nombre} no tiene saldo fiado pendiente.`,
        HttpStatus.CONFLICT,
      );
    }

    const saldoObjetivo = cuentas.reduce((suma, c) => suma.plus(c.saldo), new Prisma.Decimal(0));
    const saldoAnteriorTotal = await op.deudaCliente(clienteId);
    const montoCobrar = new Prisma.Decimal(d.monto.toFixed(2));

    if (montoCobrar.gt(saldoObjetivo)) {
      throw new ErrorNegocio(
        'MONTO_EXCEDE_SALDO',
        `El monto (${textoMonto(montoCobrar)}) supera el saldo pendiente (${textoMonto(saldoObjetivo)}).`,
        HttpStatus.BAD_REQUEST,
      );
    }

    let cambio = new Prisma.Decimal(0);
    if (metodo.afecta_efectivo && d.montoRecibido !== undefined) {
      const recibido = new Prisma.Decimal(d.montoRecibido.toFixed(2));
      if (recibido.lt(montoCobrar)) {
        throw new ErrorNegocio(
          'PAGO_INSUFICIENTE',
          `El efectivo recibido (${textoMonto(recibido)}) es menor al monto a cobrar (${textoMonto(montoCobrar)}).`,
          HttpStatus.BAD_REQUEST,
        );
      }
      cambio = recibido.minus(montoCobrar).toDecimalPlaces(2);
    }

    let restante = montoCobrar;
    const pagosCreados: PagoFiadoDetalle[] = [];
    const cuentasAfectadas: CuentaAfectadaFiado[] = [];
    let indicePago = 0;

    for (const cuenta of cuentas) {
      if (restante.lte(0)) break;
      const aplicado = Prisma.Decimal.min(restante, cuenta.saldo).toDecimalPlaces(2);
      if (aplicado.lte(0)) continue;

      const cambioEstePago = indicePago === 0 && metodo.afecta_efectivo ? cambio : new Prisma.Decimal(0);
      const recibidoEstePago = metodo.afecta_efectivo ? aplicado.plus(cambioEstePago) : null;

      const pago = await op.crearPago({
        cuenta_id: cuenta.id,
        jornada_id: turno.jornada_id,
        turno_id: turno.id,
        metodo_pago_id: metodo.id,
        monto: aplicado,
        monto_recibido: recibidoEstePago,
        cambio: cambioEstePago,
        estado: metodo.afecta_efectivo ? 'CONFIRMADO' : 'PENDIENTE',
        es_cobro_de_fiado: true,
        confirmado_por_id: metodo.afecta_efectivo ? ctx.usuarioId : null,
        confirmado_en: metodo.afecta_efectivo ? ahora : null,
        referencia: d.referencia || null,
        clave_idempotencia: indicePago === 0 ? clave : null,
        registrado_por_id: ctx.usuarioId,
        fecha: ahora,
      });

      const nuevoPagado = cuenta.total_pagado.plus(aplicado).toDecimalPlaces(2);
      const nuevoSaldo = Prisma.Decimal.max(0, cuenta.saldo.minus(aplicado)).toDecimalPlaces(2);
      const nuevoEstado = nuevoSaldo.lte(0) ? ('COBRADA' as const) : ('CREDITO' as const);

      await op.actualizarCuenta(cuenta.id, {
        total_pagado: nuevoPagado,
        saldo: nuevoSaldo,
        estado: nuevoEstado,
      });

      pagosCreados.push({
        id: pago.id,
        cuentaId: cuenta.id,
        cuentaNumero: cuenta.numero,
        metodo: { codigo: metodo.codigo, nombre: metodo.nombre },
        monto: Number(aplicado),
        estado: pago.estado,
        esCobroDeFiado: true,
        referencia: pago.referencia,
        fecha: pago.fecha.toISOString(),
      });
      cuentasAfectadas.push({
        cuentaId: cuenta.id,
        numero: cuenta.numero,
        aplicado: Number(aplicado),
        saldoRestante: Number(nuevoSaldo),
        estado: nuevoEstado,
      });

      restante = restante.minus(aplicado);
      indicePago += 1;
    }

    const saldoRestanteTotal = Prisma.Decimal.max(0, saldoAnteriorTotal.minus(montoCobrar)).toDecimalPlaces(2);

    return {
      clienteId: cliente.id,
      clienteNombre: cliente.nombre,
      montoCobrado: Number(montoCobrar),
      cambio: Number(cambio),
      saldoAnterior: Number(saldoAnteriorTotal),
      saldoRestante: Number(saldoRestanteTotal),
      pagos: pagosCreados,
      cuentasAfectadas,
    };
  }
}

function aClienteDetalle(c: ClienteFila): ClienteDetalle {
  const deuda = c.cuentas.reduce((suma, cuenta) => suma.plus(cuenta.saldo), new Prisma.Decimal(0));
  return {
    id: c.id,
    tipo: c.tipo,
    nombre: c.nombre,
    telefono: c.telefono,
    correo: c.correo,
    tipoDocumento: c.tipo_documento,
    numeroDocumento: c.numero_documento,
    complemento: c.complemento,
    documento: c.numero_documento ? [c.numero_documento, c.complemento].filter(Boolean).join('-') : null,
    razonSocial: c.razon_social,
    limiteCredito: Number(c.limite_credito),
    saldoPendiente: Number(deuda),
    disponible: Number(Prisma.Decimal.max(0, c.limite_credito.minus(deuda))),
    notas: c.notas,
    cuentasPendientes: c.cuentas.length,
    creadoEn: c.creado_en.toISOString(),
  };
}

function errorDocumentoDuplicado(): ErrorNegocio {
  return new ErrorNegocio(
    'DOCUMENTO_DUPLICADO',
    'Ya existe un cliente registrado con ese número de documento.',
    HttpStatus.CONFLICT,
  );
}

async function exigirTurnoAbiertoCliente(
  op: OperacionesCliente,
  usuarioId: string,
): Promise<{ id: string; jornada_id: string }> {
  const turno = await op.turnoAbierto(usuarioId);
  if (turno) return turno;
  if (!(await op.hayJornadaAbierta())) {
    throw new ErrorNegocio(
      'SIN_JORNADA',
      'No hay una jornada abierta en esta sucursal. Ábrela en Caja antes de continuar.',
      HttpStatus.CONFLICT,
    );
  }
  throw new ErrorNegocio(
    'SIN_TURNO',
    'No hay un turno de caja abierto. Abre un turno en Caja antes de continuar.',
    HttpStatus.CONFLICT,
  );
}

function huellaCobroFiado(clienteId: string, d: DatosCobroFiado): string {
  const contenido = [
    clienteId,
    d.cuentaId ?? null,
    d.metodoPagoId,
    d.monto,
    d.montoRecibido ?? null,
    d.referencia || null,
  ];
  return createHash('sha256').update(JSON.stringify(contenido)).digest('hex');
}
