/**
 * Semilla: catálogos globales (permisos, denominaciones del BCB, unidades).
 * Es idempotente: se puede ejecutar varias veces sin duplicar.
 * Los datos de una organización nueva (roles, métodos de pago, motivos, tipos de mesa)
 * los crea el servicio de alta de organización con `datosInicialesOrganizacion`.
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PERMISOS } from '@taco/shared';
import { PrismaClient } from '../src/generated/prisma/client.js';

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL ?? '' }),
});

// Cortes vigentes de curso legal (verificar circular del BCB antes de producción)
const DENOMINACIONES = [
  { valor: '200', tipo: 'BILLETE', etiqueta: 'Bs 200' },
  { valor: '100', tipo: 'BILLETE', etiqueta: 'Bs 100' },
  { valor: '50', tipo: 'BILLETE', etiqueta: 'Bs 50' },
  { valor: '20', tipo: 'BILLETE', etiqueta: 'Bs 20' },
  { valor: '10', tipo: 'BILLETE', etiqueta: 'Bs 10' },
  { valor: '5', tipo: 'MONEDA', etiqueta: 'Bs 5' },
  { valor: '2', tipo: 'MONEDA', etiqueta: 'Bs 2' },
  { valor: '1', tipo: 'MONEDA', etiqueta: 'Bs 1' },
  { valor: '0.5', tipo: 'MONEDA', etiqueta: '50 ctvs' },
  { valor: '0.2', tipo: 'MONEDA', etiqueta: '20 ctvs' },
  { valor: '0.1', tipo: 'MONEDA', etiqueta: '10 ctvs' },
] as const;

const UNIDADES = [
  { codigo: 'UND', nombre: 'Unidad', abreviatura: 'u' },
  { codigo: 'BOT', nombre: 'Botella', abreviatura: 'bot' },
  { codigo: 'VAS', nombre: 'Vaso', abreviatura: 'vaso' },
  { codigo: 'LT', nombre: 'Litro', abreviatura: 'l' },
  { codigo: 'KG', nombre: 'Kilogramo', abreviatura: 'kg' },
  { codigo: 'PQ', nombre: 'Paquete', abreviatura: 'paq' },
  { codigo: 'HR', nombre: 'Hora', abreviatura: 'h' },
];

async function main(): Promise<void> {
  for (const [i, p] of PERMISOS.entries()) {
    await db.permiso.upsert({
      where: { codigo: p.codigo },
      update: { modulo: p.modulo, descripcion: p.descripcion, tipo_valor: p.tipo, orden: i },
      create: { codigo: p.codigo, modulo: p.modulo, descripcion: p.descripcion, tipo_valor: p.tipo, orden: i },
    });
  }
  for (const [i, d] of DENOMINACIONES.entries()) {
    await db.denominacion.upsert({
      where: { moneda_valor_tipo: { moneda: 'BOB', valor: d.valor, tipo: d.tipo } },
      update: { etiqueta: d.etiqueta, orden: i },
      create: { moneda: 'BOB', valor: d.valor, tipo: d.tipo, etiqueta: d.etiqueta, orden: i },
    });
  }
  for (const u of UNIDADES) {
    await db.unidadMedida.upsert({ where: { codigo: u.codigo }, update: u, create: u });
  }
  console.log(`Semilla aplicada: ${PERMISOS.length} permisos, ${DENOMINACIONES.length} denominaciones, ${UNIDADES.length} unidades.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
