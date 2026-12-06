/**
 * Datos de DEMOSTRACIÓN (solo desarrollo): Billar El Junte con 3 sucursales, usuarios,
 * mesas con foto, tarifas, productos, una jornada y un turno abiertos y partidas en curso.
 *
 * Uso:  pnpm --filter @taco/backend db:demo
 * Para empezar de cero: pnpm --filter @taco/backend db:reiniciar  (borra y vuelve a crear la base)
 *
 * CREDENCIALES DE DEMO (no usar en producción):
 *   Admin      admin@gmail.com         / admin123454321    (propietario, todas las sucursales)
 *   Dueño      dueno@eljunte.demo      / DemoTaco2026      (todas las sucursales)
 *   Encargado  encargado@eljunte.demo  / DemoTaco2026      PIN 2468 (Centro y Equipetrol)
 *   Cajera     Mariela R.              PIN 1357 (Centro)
 *   Cajera     Carla V.                PIN 8642 (Equipetrol)
 *   Dispositivo de demo (para ingresar con PIN): token DEMO-TABLET-CENTRO-0001
 */
import 'dotenv/config';
import { createHash } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import * as argon2 from 'argon2';
import {
  PERMISOS,
  ROL_BARRA,
  ROLES_INICIALES,
  costoTrasEntrada,
  costoUnitarioBase,
  type TarifaAplicada,
} from '@taco/shared';
import { Prisma, PrismaClient } from '../src/generated/prisma/client.js';

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL ?? '' }) });

const CLAVE_DEMO = 'DemoTaco2026';
const ADMIN_CORREO = 'admin@gmail.com';
const ADMIN_CLAVE = 'admin123454321';
export const TOKEN_DISPOSITIVO_DEMO = 'DEMO-TABLET-CENTRO-0001';
const ZONA = 'America/La_Paz';
const ahora = new Date();
const minutos = (m: number) => new Date(ahora.getTime() - m * 60_000);
const sha256 = (t: string) => createHash('sha256').update(t).digest('hex');

/** Fecha operativa: si son antes de las 06:00 en La Paz, cuenta el día anterior */
function fechaOperativa(): Date {
  const local = new Date(ahora.toLocaleString('en-US', { timeZone: ZONA }));
  if (local.getHours() < 6) local.setDate(local.getDate() - 1);
  return new Date(Date.UTC(local.getFullYear(), local.getMonth(), local.getDate()));
}
const hora = (hhmm: string) => new Date(`1970-01-01T${hhmm}:00Z`);

async function main(): Promise<void> {
  if (await db.organizacion.findFirst({ where: { nombre_comercial: 'Billar El Junte' } })) {
    console.log('La demo ya existe. Para recrearla: pnpm --filter @taco/backend db:reiniciar');
    return;
  }

  await db.$transaction(
    async (tx) => {
      const org = await tx.organizacion.create({
        data: { nombre_comercial: 'Billar El Junte', razon_social: 'Billar El Junte S.R.L.', nit: '1031567020', telefono: '3 336-4521' },
      });
      const archivo = (ruta: string, mime = 'image/webp') =>
        tx.archivo.create({
          data: { organizacion_id: org.id, ruta, tipo_mime: mime, tamano_bytes: 0, hash_sha256: sha256(ruta) },
        });

      // ---- Catálogos de la organización
      const rolesCreados: Record<string, string> = {};
      const permisos = await tx.permiso.findMany();
      const idPermiso = new Map(permisos.map((p) => [p.codigo, p.id]));
      if (idPermiso.size < PERMISOS.length) throw new Error('Falta la semilla de catálogos: pnpm --filter @taco/backend db:semilla');
      const rolesConPermisos = { ...ROLES_INICIALES, Barra: ROL_BARRA };
      for (const [nombre, valores] of Object.entries(rolesConPermisos)) {
        const rol = await tx.rol.create({ data: { organizacion_id: org.id, nombre, es_sistema: true } });
        rolesCreados[nombre] = rol.id;
        await tx.rolPermiso.createMany({
          data: Object.entries(valores).map(([codigo, valor]) => ({ rol_id: rol.id, permiso_id: idPermiso.get(codigo)!, valor })),
        });
      }
      const metodos = [
        ['EFECTIVO', 'Efectivo', true, false],
        ['QR', 'QR', false, true],
        ['TARJETA_DEBITO', 'Tarjeta de débito', false, true],
        ['TRANSFERENCIA', 'Transferencia', false, true],
        ['FIADO', 'Fiado', false, false],
        ['CORTESIA', 'Cortesía', false, false],
      ] as const;
      for (const [i, [codigo, nombre, efectivo, conciliar]] of metodos.entries()) {
        await tx.metodoPago.create({
          data: { organizacion_id: org.id, codigo, nombre, afecta_efectivo: efectivo, requiere_conciliacion: conciliar, requiere_referencia: conciliar, orden: i },
        });
      }
      await tx.motivoMovimiento.createMany({
        data: [
          { organizacion_id: org.id, tipo: 'GASTO_MENOR', nombre: 'Hielo', monto_requiere_autorizacion: '100' },
          { organizacion_id: org.id, tipo: 'GASTO_MENOR', nombre: 'Limpieza', monto_requiere_autorizacion: '100' },
          { organizacion_id: org.id, tipo: 'GASTO_MENOR', nombre: 'Transporte', monto_requiere_autorizacion: '100' },
          { organizacion_id: org.id, tipo: 'ADELANTO', nombre: 'Sueldo del día', monto_requiere_autorizacion: '150' },
          { organizacion_id: org.id, tipo: 'PAGO_PROVEEDOR', nombre: 'Pago a proveedor' },
          { organizacion_id: org.id, tipo: 'INGRESO_DUENO', nombre: 'Cambio del dueño' },
          { organizacion_id: org.id, tipo: 'SANGRIA_SALIDA', nombre: 'Sangría a caja fuerte' },
          { organizacion_id: org.id, tipo: 'SANGRIA_ENTRADA', nombre: 'Entrada de sangría' },
        ],
      });
      const tipos: Record<string, string> = {};
      for (const [codigo, nombre, cobra] of [
        ['POOL', 'Pool', true], ['SNOOKER', 'Snooker', true], ['CARAMBOLA', 'Carambola', true], ['CONSUMO', 'Consumo', false],
      ] as const) {
        tipos[codigo] = (await tx.tipoMesa.create({ data: { organizacion_id: org.id, codigo, nombre, cobra_tiempo: cobra } })).id;
      }

      // ---- Personas y usuarios
      const hashClave = await argon2.hash(CLAVE_DEMO, { type: argon2.argon2id });
      const persona = (nombres: string, apellidos: string, ci: string) =>
        tx.persona.create({ data: { organizacion_id: org.id, nombres, apellidos, tipo_documento: 'CI', numero_documento: ci } });
      const pAlex = await persona('Alex', 'Cerezo', '7012345');
      const pJorge = await persona('Jorge', 'Aguilera', '6123456');
      const pMariela = await persona('Mariela', 'Rojas', '8234567');
      const pCarla = await persona('Carla', 'Vaca', '9345678');
      const dueno = await tx.usuario.create({
        data: { organizacion_id: org.id, persona_id: pAlex.id, correo: 'dueno@eljunte.demo', hash_contrasena: hashClave, es_propietario: true, debe_cambiar_clave: false },
      });
      const encargado = await tx.usuario.create({
        data: { organizacion_id: org.id, persona_id: pJorge.id, correo: 'encargado@eljunte.demo', hash_contrasena: hashClave, debe_cambiar_clave: false },
      });
      const mariela = await tx.usuario.create({ data: { organizacion_id: org.id, persona_id: pMariela.id, debe_cambiar_clave: false } });
      const carla = await tx.usuario.create({ data: { organizacion_id: org.id, persona_id: pCarla.id, debe_cambiar_clave: false } });

      // ---- Sucursales
      const datosSucursales = [
        { codigo: 'CEN', nombre: 'Sucursal Centro', direccion: 'Av. Cañoto 455', foto: 'centro' },
        { codigo: 'EQU', nombre: 'Sucursal Equipetrol', direccion: '4.º anillo, Equipetrol', foto: 'equipetrol' },
        { codigo: 'P3K', nombre: 'Sucursal Plan 3000', direccion: 'Av. Paurito', foto: 'plan-3000' },
      ];
      const sucursales: Record<string, string> = {};
      for (const s of datosSucursales) {
        const img = await archivo(`/demo/sucursales/${s.foto}.webp`);
        sucursales[s.codigo] = (
          await tx.sucursal.create({
            data: { organizacion_id: org.id, codigo: s.codigo, nombre: s.nombre, direccion: s.direccion, ciudad: 'Santa Cruz', telefono: '3 336-4521', imagen_id: img.id },
          })
        ).id;
      }
      const cen = sucursales.CEN!;
      const equ = sucursales.EQU!;
      const p3k = sucursales.P3K!;

      const hashPin = (pin: string) => argon2.hash(pin, { type: argon2.argon2id });
      await tx.usuarioSucursal.createMany({
        data: [
          { usuario_id: dueno.id, sucursal_id: cen, rol_id: rolesCreados['Dueño']! },
          { usuario_id: dueno.id, sucursal_id: equ, rol_id: rolesCreados['Dueño']! },
          { usuario_id: dueno.id, sucursal_id: p3k, rol_id: rolesCreados['Dueño']! },
          { usuario_id: encargado.id, sucursal_id: cen, rol_id: rolesCreados['Encargado']!, hash_pin: await hashPin('2468') },
          { usuario_id: encargado.id, sucursal_id: equ, rol_id: rolesCreados['Encargado']!, hash_pin: await hashPin('2468') },
          { usuario_id: mariela.id, sucursal_id: cen, rol_id: rolesCreados['Cajero']!, hash_pin: await hashPin('1357') },
          { usuario_id: carla.id, sucursal_id: equ, rol_id: rolesCreados['Cajero']!, hash_pin: await hashPin('8642') },
        ],
      });
      await tx.dispositivo.create({
        data: { sucursal_id: cen, nombre: 'Tablet de caja (demo)', tipo: 'TABLET', hash_token: sha256(TOKEN_DISPOSITIVO_DEMO), registrado_por: dueno.id },
      });

      // ---- Tarifas por sucursal
      const todosLosDias = [1, 2, 3, 4, 5, 6, 7];
      async function tarifa(sucursalId: string, nombre: string, dia: number, noche: number, extra?: { paquete: number; minutos: number }) {
        const t = await tx.tarifa.create({
          data: {
            sucursal_id: sucursalId, nombre, modalidad: extra ? 'PAQUETE' : 'POR_HORA',
            minutos_bloque: 15, minutos_tolerancia: 5, minutos_minimo: 30, redondeo: '0.50',
            precio_paquete: extra ? String(extra.paquete) : null, minutos_paquete: extra?.minutos ?? null,
          },
        });
        await tx.tarifaFranja.createMany({
          data: [
            { tarifa_id: t.id, nombre: 'Día', dias_semana: todosLosDias, hora_inicio: hora('09:00'), hora_fin: hora('18:00'), precio_hora: String(dia) },
            { tarifa_id: t.id, nombre: 'Noche', dias_semana: todosLosDias, hora_inicio: hora('18:00'), hora_fin: hora('09:00'), precio_hora: String(noche) },
          ],
        });
        const aplicada: TarifaAplicada = {
          modalidad: extra ? 'PAQUETE' : 'POR_HORA', minutosBloque: 15, minutosTolerancia: 5, minutosMinimo: 30, redondeo: 0.5,
          precioPaquete: extra?.paquete ?? null, minutosPaquete: extra?.minutos ?? null, cruceFranja: 'PRORRATEO', zonaHoraria: ZONA,
          franjas: [
            { nombre: 'Día', diasSemana: todosLosDias, horaInicio: '09:00', horaFin: '18:00', precioHora: dia },
            { nombre: 'Noche', diasSemana: todosLosDias, horaInicio: '18:00', horaFin: '09:00', precioHora: noche },
          ],
        };
        return { id: t.id, aplicada };
      }

      // ---- Mesas (Centro completa, las otras sucursales con menos mesas)
      type DefMesa = { codigo: string; nombre: string; desc: string; tipo: string; zona: string; tarifa: string | null; color: string; foto: string; estado?: 'INACTIVA' };
      async function crearSucursalOperativa(sucursalId: string, defs: DefMesa[]) {
        const zonas: Record<string, string> = {};
        for (const [i, z] of [...new Set(defs.map((d) => d.zona))].entries()) {
          zonas[z] = (await tx.zona.create({ data: { sucursal_id: sucursalId, nombre: z, orden: i } })).id;
        }
        const tarifas: Record<string, { id: string; aplicada: TarifaAplicada }> = {
          Pool: await tarifa(sucursalId, 'Pool', 15, 20),
          'Pool VIP': await tarifa(sucursalId, 'Pool VIP', 25, 30),
          Snooker: await tarifa(sucursalId, 'Snooker', 20, 25),
        };
        const mesas: Record<string, string> = {};
        for (const [i, d] of defs.entries()) {
          const img = await archivo(`/demo/mesas/${d.foto}.webp`);
          mesas[d.codigo] = (
            await tx.mesa.create({
              data: {
                sucursal_id: sucursalId, zona_id: zonas[d.zona], tipo_mesa_id: tipos[d.tipo]!, tarifa_id: d.tarifa ? tarifas[d.tarifa]!.id : null,
                codigo: d.codigo, nombre: d.nombre, descripcion: d.desc, color_insignia: d.color, imagen_id: img.id, orden: i,
                estado_fisico: d.estado ?? 'ACTIVA',
              },
            })
          ).id;
        }
        const caja = await tx.caja.create({ data: { sucursal_id: sucursalId, codigo: '099', nombre: 'Caja principal', tipo: 'MOSTRADOR', fondo_estandar: '200' } });
        await tx.caja.create({ data: { sucursal_id: sucursalId, codigo: 'CF', nombre: 'Caja fuerte', tipo: 'TESORERIA' } });
        await tx.cuentaBancaria.create({ data: { sucursal_id: sucursalId, banco: 'Banco de demostración', numero_enmascarado: '****4521', titular: 'Billar El Junte S.R.L.', uso: 'QR' } });
        await tx.configuracionTicket.create({
          data: { sucursal_id: sucursalId, nombre_negocio: 'BILLAR EL JUNTE', pie: 'Este ticket no es factura. ¡Gracias por su visita!' },
        });
        for (const tipo of ['CUENTA', 'TICKET', 'TURNO', 'COMPRA'] as const) {
          await tx.correlativo.create({ data: { sucursal_id: sucursalId, tipo, ultimo_numero: 0 } });
        }
        return { mesas, tarifas, caja };
      }

      const mesasCentro: DefMesa[] = [
        { codigo: '1', nombre: 'Pool 1', desc: 'Pool 9 pies', tipo: 'POOL', zona: 'Zona A', tarifa: 'Pool', color: '#F2B705', foto: 'pool-1' },
        { codigo: '2', nombre: 'Pool 2', desc: 'Pool 9 pies', tipo: 'POOL', zona: 'Zona A', tarifa: 'Pool', color: '#1F4FD8', foto: 'pool-2' },
        { codigo: '3', nombre: 'Pool 3', desc: 'Pool 9 pies', tipo: 'POOL', zona: 'Zona A', tarifa: 'Pool', color: '#D7261E', foto: 'pool-3' },
        { codigo: '4', nombre: 'VIP', desc: 'Pool 9 pies', tipo: 'POOL', zona: 'Zona B', tarifa: 'Pool VIP', color: '#6B2FA3', foto: 'vip' },
        { codigo: '5', nombre: 'Pool 5', desc: 'Pool 8 pies', tipo: 'POOL', zona: 'Zona B', tarifa: 'Pool', color: '#E8730C', foto: 'pool-5' },
        { codigo: '6', nombre: 'Pool 6', desc: 'Pool 8 pies', tipo: 'POOL', zona: 'Zona B', tarifa: 'Pool', color: '#0F7A45', foto: 'pool-6' },
        { codigo: '7', nombre: 'Pool 7', desc: 'Pool 9 pies', tipo: 'POOL', zona: 'Zona B', tarifa: 'Pool', color: '#8B1E1E', foto: 'pool-7' },
        { codigo: '8', nombre: 'Snooker', desc: 'Snooker 12 pies', tipo: 'SNOOKER', zona: 'Zona C', tarifa: 'Snooker', color: '#0B0B0B', foto: 'snooker' },
        { codigo: 'M1', nombre: 'Consumo 1', desc: 'Solo consumo', tipo: 'CONSUMO', zona: 'Barra', tarifa: null, color: '#3A3A3C', foto: 'consumo-1' },
        { codigo: 'M2', nombre: 'Consumo 2', desc: 'Solo consumo', tipo: 'CONSUMO', zona: 'Barra', tarifa: null, color: '#3A3A3C', foto: 'consumo-2' },
      ];
      const centro = await crearSucursalOperativa(cen, mesasCentro);
      await crearSucursalOperativa(equ, mesasCentro.filter((m) => ['1', '2', '3', '4', '8', 'M1'].includes(m.codigo)));
      await crearSucursalOperativa(p3k, mesasCentro.filter((m) => ['1', '2', '5', '6', 'M1'].includes(m.codigo)));

      // ---- Productos (Centro)
      const unidades = await tx.unidadMedida.findMany();
      const und = (c: string) => unidades.find((u) => u.codigo === c)!.id;
      const cats: Record<string, string> = {};
      for (const [i, c] of ['Cervezas', 'Gaseosas', 'Tragos', 'Cigarrillos', 'Snacks', 'Combos'].entries()) {
        cats[c] = (await tx.categoriaProducto.create({ data: { sucursal_id: cen, nombre: c, orden: i } })).id;
      }
      const defsProd = [
        ['P001', 'Paceña 620 ml', 'Cervezas', 18, 12.75, 46, 24, 'pacena-620', 'UND'],
        ['P002', 'Huari 620 ml', 'Cervezas', 20, 13, 8, 12, 'huari-620', 'UND'],
        ['P003', 'Coca-Cola 2 L', 'Gaseosas', 18, 12, 21, 10, 'coca-cola-2l', 'UND'],
        ['P004', 'Chuflay', 'Tragos', 25, 9, 0, 0, 'chuflay', 'VAS'],
        ['P005', 'Cigarrillos (unidad)', 'Cigarrillos', 1.5, 1.1, 30, 10, 'cigarrillos', 'UND'],
        ['P006', 'Papas fritas', 'Snacks', 9, 6, 14, 10, 'papas-fritas', 'PQ'],
        ['P007', 'Agua 1,5 L', 'Gaseosas', 8, 4.5, 25, 10, 'agua-1500', 'UND'],
        ['P008', 'Corona 355 ml', 'Cervezas', 22, 15.5, 18, 12, 'corona-355', 'UND'],
        ['P009', 'Maní salado', 'Snacks', 8, 5, 20, 10, 'mani-salado', 'PQ'],
        ['P010', 'Singani 1 L', 'Tragos', 120, 85, 6, 6, 'singani-1l', 'BOT'],
        ['P011', 'Coca-Cola lata', 'Gaseosas', 8, 5.5, 40, 20, 'coca-cola-lata', 'UND'],
        ['P012', 'Fernet con Coca', 'Tragos', 30, 12, 0, 0, 'fernet-coca', 'VAS'],
      ] as const;
      const productos: Record<string, { id: string; precio: number; costo: number; controla: boolean }> = {};
      for (const [codigo, nombre, cat, precio, costo, stock, minimo, foto, unidad] of defsProd) {
        const preparado = stock === 0;
        const vaABarra = cat === 'Cervezas' || cat === 'Tragos' || preparado;
        const img = await archivo(`/demo/productos/${foto}.webp`);
        const p = await tx.producto.create({
          data: {
            sucursal_id: cen, categoria_id: cats[cat]!, unidad_medida_id: und(unidad), codigo, nombre, imagen_id: img.id,
            tipo: preparado ? 'PREPARADO' : 'SIMPLE', precio_venta: String(precio), costo_promedio: String(costo),
            controla_stock: !preparado, va_a_barra: vaABarra, stock_actual: String(stock), stock_minimo: String(minimo),
          },
        });
        productos[codigo] = { id: p.id, precio, costo, controla: !preparado };
        if (!preparado) {
          await tx.movimientoInventario.create({
            data: {
              sucursal_id: cen,
              producto_id: p.id,
              tipo: 'AJUSTE_ENTRADA',
              cantidad: String(stock),
              costo_unitario: String(costo),
              saldo_resultante: String(stock),
              motivo: 'Inventario inicial (demo)',
              usuario_id: dueno.id,
              fecha: new Date(fechaOperativa().getTime() - 15 * 86_400_000 + 14 * 3_600_000),
            },
          });
        }
      }
      // Fraccionamiento: los cigarrillos se compran por cajetilla de 20
      const cajetilla = await tx.presentacion.create({
        data: { producto_id: productos.P005!.id, nombre: 'Cajetilla x20', factor: '20' },
      });

      // Combo: al venderlo salen la cerveza y las papas, no una ficha propia
      const combo = await tx.producto.create({
        data: {
          sucursal_id: cen,
          categoria_id: cats['Combos']!,
          unidad_medida_id: und('UND'),
          codigo: 'P013',
          nombre: 'Combo cerveza y papas',
          tipo: 'COMBO',
          precio_venta: '25',
          costo_promedio: '18.75',
          controla_stock: false,
          va_a_barra: true,
          stock_actual: '0',
          stock_minimo: '0',
        },
      });
      await tx.componenteProducto.createMany({
        data: [
          { producto_id: combo.id, componente_id: productos.P001!.id, cantidad: '1' },
          { producto_id: combo.id, componente_id: productos.P006!.id, cantidad: '1' },
        ],
      });
      productos.P013 = { id: combo.id, precio: 25, costo: 18.75, controla: false };

      // ---- Proveedores y compras de ejemplo (Centro)
      const provPacena = await tx.proveedor.create({
        data: {
          sucursal_id: cen,
          razon_social: 'Distribuidora Paceña',
          nit: '1020304050',
          contacto: 'Depósito',
          telefono: '22110033',
          correo: 'ventas@distpacena.demo',
          direccion: 'Av. Cristo Redentor km 5',
          dias_credito: 15,
        },
      });
      const provEmbol = await tx.proveedor.create({
        data: {
          sucursal_id: cen,
          razon_social: 'Embol Santa Cruz',
          nit: '1028451021',
          contacto: 'Carlos Méndez',
          telefono: '33451200',
          correo: 'pedidos@embol.demo',
          direccion: 'Parque Industrial Mz. 12',
          dias_credito: 7,
        },
      });
      const provBosque = await tx.proveedor.create({
        data: {
          sucursal_id: cen,
          razon_social: 'Comercializadora El Bosque',
          nit: '1045982018',
          contacto: 'Lucía Paredes',
          telefono: '77654321',
          correo: 'ventas@elbosque.demo',
          direccion: 'Av. Mutualista 3er anillo',
          dias_credito: 0,
        },
      });
      await tx.proveedorProducto.createMany({
        data: [
          { proveedor_id: provPacena.id, producto_id: productos.P001!.id, costo_referencial: '12.75' },
          { proveedor_id: provPacena.id, producto_id: productos.P002!.id, costo_referencial: '13.00' },
          { proveedor_id: provPacena.id, producto_id: productos.P008!.id, costo_referencial: '15.50' },
          { proveedor_id: provEmbol.id, producto_id: productos.P003!.id, costo_referencial: '12.00' },
          { proveedor_id: provEmbol.id, producto_id: productos.P007!.id, costo_referencial: '4.50' },
          { proveedor_id: provEmbol.id, producto_id: productos.P011!.id, costo_referencial: '5.50' },
          { proveedor_id: provBosque.id, producto_id: productos.P005!.id, costo_referencial: '1.10' },
          { proveedor_id: provBosque.id, producto_id: productos.P006!.id, costo_referencial: '6.00' },
          { proveedor_id: provBosque.id, producto_id: productos.P009!.id, costo_referencial: '5.00' },
        ],
      });

      const fechaBase = fechaOperativa();
      const fechaDiasAtras = (dias: number) => {
        const d = new Date(fechaBase.getTime());
        d.setUTCDate(d.getUTCDate() - dias);
        return d;
      };
      const sumarDias = (fecha: Date, dias: number) => {
        const d = new Date(fecha.getTime());
        d.setUTCDate(d.getUTCDate() + dias);
        return d;
      };
      // 10:00 hora de La Paz (14:00 UTC) de cada fecha para mantener orden cronológico en el kardex
      const momentoDelDia = (fecha: Date) => new Date(fecha.getTime() + 14 * 3_600_000);

      type DefItemCompraDemo = {
        codigo: string;
        cantidad: number;
        costoUnitario: number;
        presentacion?: { id: string; factor: number };
      };
      type DefCompraDemo = {
        proveedor: { id: string; dias_credito: number };
        haceDias: number;
        documento: string;
        condicion: 'CONTADO' | 'CREDITO';
        descuento?: number;
        items: DefItemCompraDemo[];
      };

      const comprasDemo: DefCompraDemo[] = [
        {
          proveedor: provPacena,
          haceDias: 10,
          documento: 'FAC-00412',
          condicion: 'CREDITO',
          items: [
            { codigo: 'P001', cantidad: 24, costoUnitario: 12.75 },
            { codigo: 'P008', cantidad: 12, costoUnitario: 15.5 },
          ],
        },
        {
          proveedor: provEmbol,
          haceDias: 7,
          documento: 'FAC-01895',
          condicion: 'CONTADO',
          descuento: 10,
          items: [
            { codigo: 'P003', cantidad: 12, costoUnitario: 12 },
            { codigo: 'P007', cantidad: 12, costoUnitario: 4.5 },
            { codigo: 'P011', cantidad: 24, costoUnitario: 5.5 },
          ],
        },
        {
          proveedor: provBosque,
          haceDias: 4,
          documento: 'REC-00219',
          condicion: 'CONTADO',
          items: [
            { codigo: 'P005', cantidad: 2, costoUnitario: 22, presentacion: { id: cajetilla.id, factor: 20 } },
            { codigo: 'P009', cantidad: 15, costoUnitario: 5 },
          ],
        },
        {
          proveedor: provPacena,
          haceDias: 1,
          documento: 'FAC-00489',
          condicion: 'CONTADO',
          items: [
            { codigo: 'P001', cantidad: 12, costoUnitario: 12.75 },
            { codigo: 'P008', cantidad: 6, costoUnitario: 15.5 },
          ],
        },
      ];

      let numeroCompra = 0;
      for (const c of comprasDemo) {
        numeroCompra += 1;
        const fecha = fechaDiasAtras(c.haceDias);
        const fechaMov = momentoDelDia(fecha);
        const cero = new Prisma.Decimal(0);
        let subtotal = cero;

        const lineas: {
          productoId: string;
          presentacionId: string | null;
          cantidad: Prisma.Decimal;
          factor: Prisma.Decimal;
          cantidadBase: Prisma.Decimal;
          costoUnitario: Prisma.Decimal;
          costoBase: Prisma.Decimal;
          subtotal: Prisma.Decimal;
          saldoStock: Prisma.Decimal;
        }[] = [];

        for (const item of c.items) {
          const prodRef = productos[item.codigo]!;
          const actual = await tx.producto.findUniqueOrThrow({
            where: { id: prodRef.id },
            select: { stock_actual: true, costo_promedio: true },
          });
          const cantidad = new Prisma.Decimal(item.cantidad);
          const factor = new Prisma.Decimal(item.presentacion?.factor ?? 1);
          const costoUnitario = new Prisma.Decimal(item.costoUnitario).toDecimalPlaces(4);
          const cantidadBase = cantidad.mul(factor).toDecimalPlaces(3);
          const costoBase = costoUnitarioBase(costoUnitario.toFixed(4), factor.toFixed(3));
          const saldo = costoTrasEntrada(
            actual.stock_actual.toFixed(3),
            actual.costo_promedio.toFixed(4),
            cantidadBase.toFixed(3),
            costoBase,
          );
          const lineaSubtotal = cantidad.mul(costoUnitario).toDecimalPlaces(2);
          subtotal = subtotal.plus(lineaSubtotal);

          const nuevoStock = new Prisma.Decimal(saldo.stock);
          const nuevoCosto = new Prisma.Decimal(saldo.costo);
          await tx.producto.update({
            where: { id: prodRef.id },
            data: { stock_actual: nuevoStock, costo_promedio: nuevoCosto },
          });
          prodRef.costo = Number(nuevoCosto);

          lineas.push({
            productoId: prodRef.id,
            presentacionId: item.presentacion?.id ?? null,
            cantidad,
            factor,
            cantidadBase,
            costoUnitario,
            costoBase: new Prisma.Decimal(costoBase),
            subtotal: lineaSubtotal,
            saldoStock: nuevoStock,
          });
        }

        const descuento = new Prisma.Decimal(c.descuento ?? 0);
        const total = subtotal.minus(descuento);
        const esCredito = c.condicion === 'CREDITO';
        const compraCreada = await tx.compra.create({
          data: {
            sucursal_id: cen,
            proveedor_id: c.proveedor.id,
            numero: numeroCompra,
            numero_documento: c.documento,
            fecha,
            condicion: c.condicion,
            vence_en: esCredito ? sumarDias(fecha, c.proveedor.dias_credito) : null,
            subtotal,
            descuento,
            total,
            saldo: esCredito ? total : cero,
            registrada_por_id: dueno.id,
            creado_en: fechaMov,
          },
        });

        for (const linea of lineas) {
          const itemCreado = await tx.compraItem.create({
            data: {
              compra_id: compraCreada.id,
              producto_id: linea.productoId,
              presentacion_id: linea.presentacionId,
              cantidad: linea.cantidad,
              factor: linea.factor,
              cantidad_base: linea.cantidadBase,
              costo_unitario: linea.costoUnitario,
              subtotal: linea.subtotal,
            },
          });
          await tx.movimientoInventario.create({
            data: {
              sucursal_id: cen,
              producto_id: linea.productoId,
              tipo: 'COMPRA',
              cantidad: linea.cantidadBase,
              costo_unitario: linea.costoBase,
              saldo_resultante: linea.saldoStock,
              referencia_tipo: 'compra_item',
              referencia_id: itemCreado.id,
              motivo: `Compra N.º ${numeroCompra}`,
              usuario_id: dueno.id,
              fecha: fechaMov,
            },
          });
        }
      }
      await tx.correlativo.update({
        where: { sucursal_id_tipo: { sucursal_id: cen, tipo: 'COMPRA' } },
        data: { ultimo_numero: numeroCompra },
      });

      // ---- Jornada y turno abiertos en Centro
      const jornada = await tx.jornada.create({ data: { sucursal_id: cen, fecha_operativa: fechaOperativa(), abierta_en: minutos(180) } });
      await tx.correlativo.update({ where: { sucursal_id_tipo: { sucursal_id: cen, tipo: 'TURNO' } }, data: { ultimo_numero: 1 } });
      const turno = await tx.turnoCaja.create({
        data: {
          sucursal_id: cen, caja_id: centro.caja.id, jornada_id: jornada.id, numero: 1, cajero_id: mariela.id, abierto_por_id: mariela.id,
          abierto_en: minutos(170), fondo_inicial: '200', fondo_origen: 'HEREDADO',
        },
      });
      const dens = await tx.denominacion.findMany();
      const den = (v: string) => dens.find((d) => d.valor.equals(new Prisma.Decimal(v)))!.id;
      await tx.conteoCaja.create({
        data: {
          turno_id: turno.id, tipo: 'APERTURA', total: '200', contado_por_id: mariela.id, fecha: minutos(170),
          detalles: { create: [
            { denominacion_id: den('100'), cantidad: 1, subtotal: '100' },
            { denominacion_id: den('50'), cantidad: 1, subtotal: '50' },
            { denominacion_id: den('20'), cantidad: 2, subtotal: '40' },
            { denominacion_id: den('5'), cantidad: 1, subtotal: '5' },
            { denominacion_id: den('2'), cantidad: 2, subtotal: '4' },
            { denominacion_id: den('1'), cantidad: 1, subtotal: '1' },
          ] },
        },
      });

      // ---- Partidas en curso (como el prototipo)
      let numeroCuenta = 0;
      async function abrirMesa(codigo: string, haceMin: number, opciones: { modalidad?: 'LIBRE' | 'FIJO'; contratados?: number; pausaHaceMin?: number; consumo?: [string, number][]; jugadores?: number } = {}) {
        const mesaId = centro.mesas[codigo]!;
        const def = mesasCentro.find((m) => m.codigo === codigo)!;
        numeroCuenta += 1;
        const cuenta = await tx.cuenta.create({
          data: { sucursal_id: cen, turno_id: turno.id, jornada_id: jornada.id, numero: numeroCuenta, origen: 'MESA', mesa_id: mesaId, abierta_por_id: mariela.id, abierta_en: minutos(haceMin) },
        });
        if (def.tarifa) {
          const t = centro.tarifas[def.tarifa]!;
          const sesion = await tx.sesionMesa.create({
            data: {
              sucursal_id: cen, cuenta_id: cuenta.id, mesa_id: mesaId, tarifa_id: t.id, modalidad: opciones.modalidad ?? 'LIBRE',
              minutos_contratados: opciones.contratados ?? null, aviso_minutos_antes: 5, jugadores: opciones.jugadores ?? 2,
              inicia_en: minutos(haceMin), tarifa_aplicada: t.aplicada as unknown as Prisma.InputJsonValue,
              estado: opciones.pausaHaceMin ? 'PAUSADA' : 'EN_JUEGO',
            },
          });
          if (opciones.pausaHaceMin) {
            await tx.pausaSesion.create({ data: { sesion_id: sesion.id, inicia_en: minutos(opciones.pausaHaceMin), usuario_id: mariela.id, motivo: 'Fueron a la barra' } });
          }
        }
        let total = 0;
        for (const [codigoProd, cantidad] of opciones.consumo ?? []) {
          const p = productos[codigoProd]!;
          const subtotal = p.precio * cantidad;
          total += subtotal;
          const item = await tx.itemCuenta.create({
            data: {
              sucursal_id: cen, cuenta_id: cuenta.id, tipo: 'PRODUCTO', producto_id: p.id, descripcion: defsProd.find((d) => d[0] === codigoProd)![1],
              cantidad: String(cantidad), precio_unitario: String(p.precio), costo_unitario: String(p.costo), subtotal: String(subtotal),
              agregado_por_id: mariela.id, agregado_en: minutos(Math.max(1, haceMin - 10)),
            },
          });
          if (p.controla) {
            const prod = await tx.producto.update({ where: { id: p.id }, data: { stock_actual: { decrement: cantidad } } });
            await tx.movimientoInventario.create({
              data: {
                sucursal_id: cen, producto_id: p.id, tipo: 'VENTA', cantidad: String(-cantidad), costo_unitario: String(p.costo),
                saldo_resultante: prod.stock_actual, referencia_tipo: 'item_cuenta', referencia_id: item.id, usuario_id: mariela.id,
              },
            });
          }
        }
        await tx.cuenta.update({ where: { id: cuenta.id }, data: { subtotal: String(total), total: String(total), saldo: String(total) } });
      }
      await abrirMesa('1', 107, { consumo: [['P001', 2]] });
      await abrirMesa('3', 71, { modalidad: 'FIJO', contratados: 60, consumo: [['P001', 2], ['P002', 3], ['P003', 1], ['P006', 2], ['P009', 1]] });
      await abrirMesa('4', 39, { consumo: [['P008', 2], ['P009', 1]] });
      await abrirMesa('5', 50, { pausaHaceMin: 8, consumo: [['P007', 1]] });
      await abrirMesa('6', 12);
      await abrirMesa('M1', 25, { consumo: [['P001', 2], ['P006', 2]], jugadores: 4 });
      await tx.correlativo.update({ where: { sucursal_id_tipo: { sucursal_id: cen, tipo: 'CUENTA' } }, data: { ultimo_numero: numeroCuenta } });

      // ---- Reservas de hoy
      const enMin = (m: number) => new Date(ahora.getTime() + m * 60_000);
      await tx.reserva.create({
        data: { sucursal_id: cen, mesa_id: centro.mesas['7']!, nombre_contacto: 'Carla M.', telefono_contacto: '77123456', inicia_en: enMin(40), termina_en: enMin(160), personas: 4, estado: 'CONFIRMADA', registrada_por_id: mariela.id },
      });
      await tx.reserva.create({
        data: { sucursal_id: cen, mesa_id: centro.mesas['2']!, nombre_contacto: 'Cumpleaños Diego', telefono_contacto: '77712345', inicia_en: enMin(70), termina_en: enMin(250), personas: 12, estado: 'PENDIENTE', registrada_por_id: mariela.id },
      });

      // ---- Clientes
      await tx.cliente.createMany({
        data: [
          { sucursal_id: cen, nombre: 'Diego Sánchez', telefono: '77123456', tipo_documento: 'NIT', numero_documento: '1029384015', razon_social: 'Sánchez', limite_credito: '200' },
          { sucursal_id: cen, nombre: 'Rolando M.', telefono: '76508821', limite_credito: '300' },
          { sucursal_id: cen, tipo: 'GRUPO', nombre: 'Club Los Tigres', telefono: '33450098', limite_credito: '500' },
        ],
      });

      await tx.suscripcion.create({
        data: {
          organizacion_id: org.id,
          plan_id: (await tx.plan.upsert({ where: { codigo: 'DEMO' }, update: {}, create: { codigo: 'DEMO', nombre: 'Demostración', max_sucursales: 5, max_mesas: 60, max_usuarios: 30, precio_mensual: '0' } })).id,
          inicia_en: ahora, vence_en: new Date(ahora.getTime() + 365 * 86_400_000), estado: 'PRUEBA',
        },
      });
    },
    { timeout: 120_000 },
  );
  console.log('Demo creada: Billar El Junte (3 sucursales). Credenciales en el encabezado de prisma/demo.ts');
}

/**
 * Usuario administrador de la demo: propietario con rol Dueño en todas las sucursales.
 * Es idempotente: si la demo ya existe, solo lo crea o le restablece la clave.
 */
async function asegurarAdministrador(): Promise<void> {
  const org = await db.organizacion.findFirst({ where: { nombre_comercial: 'Billar El Junte' } });
  if (!org) return;
  const rolDueno = await db.rol.findFirst({ where: { organizacion_id: org.id, nombre: 'Dueño' } });
  if (!rolDueno) return;
  const hash = await argon2.hash(ADMIN_CLAVE, { type: argon2.argon2id });

  let admin = await db.usuario.findFirst({ where: { organizacion_id: org.id, correo: ADMIN_CORREO } });
  if (admin) {
    admin = await db.usuario.update({
      where: { id: admin.id },
      data: { hash_contrasena: hash, es_propietario: true, debe_cambiar_clave: false },
    });
  } else {
    const persona = await db.persona.create({
      data: { organizacion_id: org.id, nombres: 'Administrador', apellidos: 'General' },
    });
    admin = await db.usuario.create({
      data: { organizacion_id: org.id, persona_id: persona.id, correo: ADMIN_CORREO, hash_contrasena: hash, es_propietario: true, debe_cambiar_clave: false },
    });
  }

  const sucursales = await db.sucursal.findMany({ where: { organizacion_id: org.id }, select: { id: true } });
  for (const s of sucursales) {
    const existe = await db.usuarioSucursal.findFirst({ where: { usuario_id: admin.id, sucursal_id: s.id } });
    if (!existe) {
      await db.usuarioSucursal.create({ data: { usuario_id: admin.id, sucursal_id: s.id, rol_id: rolDueno.id } });
    }
  }
  console.log(`Administrador listo: ${ADMIN_CORREO} (Dueño en ${sucursales.length} sucursales).`);
}

main()
  .then(() => asegurarAdministrador())
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
