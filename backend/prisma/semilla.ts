/**
 * Semilla: catálogos globales (permisos, denominaciones del BCB, unidades).
 * Es idempotente: se puede ejecutar varias veces sin duplicar.
 * Los datos de una organización nueva (roles, métodos de pago, motivos, tipos de mesa)
 * los crea el servicio de alta de organización con `datosInicialesOrganizacion`.
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PERMISOS, ROL_BARRA, ROLES_INICIALES, type CodigoPermiso } from '@taco/shared';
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

/**
 * Catálogo de permisos. Un permiso que aparece por primera vez se da a los roles del sistema que
 * ya existían, según `ROLES_INICIALES`. Solo esa vez: si luego alguien se lo quita a un rol,
 * volver a sembrar no se lo devuelve.
 */
async function sembrarPermisos(): Promise<number> {
  return db.$transaction(
    async (tx) => {
      const existentes = new Set((await tx.permiso.findMany({ select: { codigo: true } })).map((p) => p.codigo));
      const nuevos: { id: string; codigo: CodigoPermiso }[] = [];
      for (const [i, p] of PERMISOS.entries()) {
        const datos = { modulo: p.modulo, descripcion: p.descripcion, tipo_valor: p.tipo, orden: i };
        const { id } = await tx.permiso.upsert({
          where: { codigo: p.codigo },
          update: datos,
          create: { codigo: p.codigo, ...datos },
          select: { id: true },
        });
        if (!existentes.has(p.codigo)) nuevos.push({ id, codigo: p.codigo });
      }

      let asignados = 0;
      const rolesConPermisos = { ...ROLES_INICIALES, Barra: ROL_BARRA } as Record<string, Partial<Record<CodigoPermiso, string>>>;
      for (const [nombre, valores] of Object.entries(rolesConPermisos)) {
        const roles = await tx.rol.findMany({
          where: { nombre, es_sistema: true },
          select: { id: true, _count: { select: { permisos: true } } },
        });
        // Un rol de sistema recién creado (sin permisos) recibe su plantilla completa;
        // los demás, solo los permisos que aparecen por primera vez.
        const todos = await tx.permiso.findMany({ select: { id: true, codigo: true } });
        const filas = roles.flatMap((rol) =>
          (rol._count.permisos === 0 ? (todos as { id: string; codigo: CodigoPermiso }[]) : nuevos).flatMap((p) => {
            const valor = valores[p.codigo];
            return valor === undefined ? [] : [{ rol_id: rol.id, permiso_id: p.id, valor }];
          }),
        );
        if (filas.length > 0) asignados += (await tx.rolPermiso.createMany({ data: filas, skipDuplicates: true })).count;
      }
      return asignados;
    },
    { timeout: 60_000 },
  );
}

async function main(): Promise<void> {
  const asignados = await sembrarPermisos();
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
  console.log(
    `Semilla aplicada: ${PERMISOS.length} permisos (${asignados} asignaciones nuevas a roles), ` +
      `${DENOMINACIONES.length} denominaciones, ${UNIDADES.length} unidades.`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
