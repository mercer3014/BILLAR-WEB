import { describe, expect, it } from 'vitest';
import {
  actualizarClienteSchema,
  cobrarFiadoSchema,
  crearClienteSchema,
  telefonoBoliviaSchema,
} from '../src/schemas/clientes.schema.js';
import { abrirMesaSchema, crearCuentaSchema } from '../src/schemas/cuentas.schema.js';
import { actualizarReservaSchema, crearReservaSchema, listarReservasSchema } from '../src/schemas/reservas.schema.js';

const UUID = '01950000-0000-7000-8000-000000000600';

describe('clientes.schema', () => {
  it('valida teléfono boliviano de 8 dígitos', () => {
    expect(telefonoBoliviaSchema.safeParse('77123456').success).toBe(true);
    expect(telefonoBoliviaSchema.safeParse('33450098').success).toBe(true);
    expect(telefonoBoliviaSchema.safeParse('7712345').success).toBe(false);
    expect(telefonoBoliviaSchema.safeParse('17123456').success).toBe(false);
    expect(telefonoBoliviaSchema.safeParse('87123456').success).toBe(false);
  });

  it('valida creación de cliente con documento, complemento y límite de crédito', () => {
    const ok = crearClienteSchema.safeParse({
      tipo: 'PERSONA',
      nombre: 'Diego Sánchez',
      telefono: '77123456',
      correo: 'diego@ejemplo.bo',
      tipoDocumento: 'CI',
      numeroDocumento: '7012345',
      complemento: '1a',
      razonSocial: 'Sánchez',
      limiteCredito: 250.5,
      notas: 'Cliente frecuente',
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.complemento).toBe('1A');
      expect(ok.data.limiteCredito).toBe(250.5);
    }

    // Complemento sin número de documento se rechaza
    expect(
      crearClienteSchema.safeParse({ nombre: 'Sin doc', complemento: '1A' }).success,
    ).toBe(false);

    // Número de documento sin tipo se rechaza
    expect(
      crearClienteSchema.safeParse({ nombre: 'Sin tipo', numeroDocumento: '7012345' }).success,
    ).toBe(false);

    // Rechaza campos desconocidos
    expect(
      crearClienteSchema.safeParse({ nombre: 'Extra', saldoPendiente: 0 }).success,
    ).toBe(false);
  });

  it('en actualización parcial no pisa valores ausentes', () => {
    const r = actualizarClienteSchema.safeParse({ nombre: 'Nuevo Nombre' });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.tipo).toBeUndefined();
      expect(r.data.limiteCredito).toBeUndefined();
    }
  });

  it('valida cobro de fiado', () => {
    expect(
      cobrarFiadoSchema.safeParse({ metodoPagoId: UUID, monto: 25.5, montoRecibido: 50 }).success,
    ).toBe(true);
    expect(cobrarFiadoSchema.safeParse({ metodoPagoId: UUID, monto: 0 }).success).toBe(false);
    expect(cobrarFiadoSchema.safeParse({ metodoPagoId: UUID, monto: 10.123 }).success).toBe(false);
  });
});

describe('reservas.schema', () => {
  const base = {
    mesaId: UUID,
    nombreContacto: 'Carla M.',
    telefonoContacto: '77123456',
    iniciaEn: '2026-11-29T22:00:00-04:00',
    terminaEn: '2026-11-30T00:00:00-04:00',
    personas: 4,
  };

  it('acepta reserva válida y con seña opcional', () => {
    expect(crearReservaSchema.safeParse(base).success).toBe(true);
    expect(
      crearReservaSchema.safeParse({
        ...base,
        sena: { monto: 50, metodoPagoId: UUID, montoRecibido: 50 },
      }).success,
    ).toBe(true);
  });

  it('rechaza rangos inválidos (fin <= inicio o mayor a 24 h)', () => {
    expect(crearReservaSchema.safeParse({ ...base, terminaEn: base.iniciaEn }).success).toBe(false);
    expect(
      crearReservaSchema.safeParse({
        ...base,
        terminaEn: '2026-11-30T23:00:00-04:00',
      }).success,
    ).toBe(false);
    expect(
      actualizarReservaSchema.safeParse({
        iniciaEn: '2026-11-29T22:00:00-04:00',
        terminaEn: '2026-11-29T21:00:00-04:00',
      }).success,
    ).toBe(false);
  });

  it('valida fecha del listado y reservaId opcional al abrir mesa', () => {
    expect(listarReservasSchema.safeParse({ fecha: '2026-11-29' }).success).toBe(true);
    expect(listarReservasSchema.safeParse({ fecha: '29/11/2026' }).success).toBe(false);
    expect(abrirMesaSchema.safeParse({ modalidad: 'LIBRE', reservaId: UUID }).success).toBe(true);
    expect(crearCuentaSchema.safeParse({ mesaId: UUID, reservaId: UUID }).success).toBe(true);
  });
});
