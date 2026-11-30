/**
 * Semilla del entorno de pruebas (sin mesas ni operación abierta).
 *
 * Uso:  pnpm --filter @taco/backend db:pruebas
 * Requiere antes: pnpm --filter @taco/backend db:semilla
 *
 * Credencial del dueño en pruebas:
 *   admin@gmail.com  /  admin123454321  (o ADMIN_CLAVE_PRUEBAS en el entorno)
 */
import 'dotenv/config';
import { createHash } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import * as argon2 from 'argon2';
import { PARAMETRO_MINUTOS_CORTESIA, PERMISOS, ROL_BARRA, ROLES_INICIALES, type TarifaAplicada } from '@taco/shared';
import { Prisma, PrismaClient } from '../src/generated/prisma/client.js';

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL ?? '' }) });

const ORG_NOMBRE = 'Billar El Junte';
const SUCURSAL_CODIGO = 'CEN';
const ADMIN_CORREO = 'admin@gmail.com';
const ADMIN_CLAVE = process.env.ADMIN_CLAVE_PRUEBAS?.trim() || 'admin123454321';
const ZONA = 'America/La_Paz';
const MOTIVO_STOCK_INICIAL = 'Inventario inicial (pruebas)';

const sha256 = (t: string) => createHash('sha256').update(t).digest('hex');
const hora = (hhmm: string) => new Date(`1970-01-01T${hhmm}:00Z`);
const todosLosDias = [1, 2, 3, 4, 5, 6, 7];

const ZONAS_DEMO = ['Zona A', 'Zona B', 'Zona C', 'Salas', 'Barra'] as const;

const TARIFAS_DEMO = [
  { nombre: 'Pool', dia: 15, noche: 20 },
  { nombre: 'Pool VIP', dia: 25, noche: 30 },
  { nombre: 'Snooker', dia: 20, noche: 25 },
  { nombre: 'Cartas', dia: 8, noche: 10 },
  { nombre: 'Karaoke', dia: 30, noche: 40 },
  { nombre: 'Sala privada', dia: 50, noche: 50, paquete: 150, minutosPaquete: 180 },
] as const;

const DEFS_PROD = [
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

const CLIENTES_DEMO = [
  { nombre: 'Diego Sánchez', telefono: '77123456', tipo_documento: 'NIT' as const, numero_documento: '1029384015', razon_social: 'Sánchez', limite_credito: '200' },
  { nombre: 'Rolando M.', telefono: '76508821', limite_credito: '300' },
  { tipo: 'GRUPO' as const, nombre: 'Club Los Tigres', telefono: '33450098', limite_credito: '500' },
  { nombre: 'Carla Mendoza', telefono: '70011223', limite_credito: '150' },
  { nombre: 'Jorge Vaca', telefono: '78845120', tipo_documento: 'CI' as const, numero_documento: '6543210', limite_credito: '250' },
  { nombre: 'Marcelo Rojas', telefono: '71234598', limite_credito: '0' },
  { nombre: 'Ana Gutiérrez', telefono: '69912345', limite_credito: '100' },
  { tipo: 'GRUPO' as const, nombre: 'Liga Universitaria de Pool', telefono: '33561200', limite_credito: '800' },
  { tipo: 'EMPRESA' as const, nombre: 'Eventos Santa Cruz SRL', telefono: '33498877', tipo_documento: 'NIT' as const, numero_documento: '304958201', razon_social: 'Eventos Santa Cruz SRL', limite_credito: '1000' },
];

/** Proveedores de prueba y los productos que entregan, con su costo referencial. */
const PROVEEDORES_PRUEBAS = [
  { razon_social: 'Distribuidora Paceña', nit: '1020304050', contacto: 'Depósito', telefono: '22110033', dias_credito: 15,
    productos: [['P001', '12.75'], ['P002', '13'], ['P008', '15.5']] },
  { razon_social: 'Embol Coca-Cola', nit: '1007045021', contacto: 'Preventa zona norte', telefono: '33440011', dias_credito: 7,
    productos: [['P003', '12'], ['P011', '5.5'], ['P007', '4.5']] },
  { razon_social: 'Snacks del Oriente', nit: '2034567018', contacto: 'Rosa Pérez', telefono: '75523310', dias_credito: 0,
    productos: [['P006', '6'], ['P009', '5'], ['P005', '1.1']] },
  { razon_social: 'Licorería La Bodega', nit: '3021987045', contacto: 'Mostrador', telefono: '33367788', dias_credito: 10,
    productos: [['P010', '85']] },
] as const;

/** Descripción y código de barras de prueba por producto (solo se completan si están vacíos). */
const EXTRA_PROD: Record<string, { descripcion: string; codigoBarras?: string }> = {
  P001: { descripcion: 'Cerveza rubia nacional, botella retornable de 620 ml.', codigoBarras: '7771609000117' },
  P002: { descripcion: 'Cerveza premium boliviana, botella de 620 ml.', codigoBarras: '7771609000216' },
  P003: { descripcion: 'Gaseosa sabor cola, botella PET de 2 litros.', codigoBarras: '7751271000318' },
  P004: { descripcion: 'Singani con gaseosa de lima limón y hielo, servido en vaso.' },
  P005: { descripcion: 'Cigarrillo suelto. También se vende por cajetilla de 20.', codigoBarras: '7790040000519' },
  P006: { descripcion: 'Papas fritas onduladas, bolsa personal de 28 g.', codigoBarras: '0041780000617' },
  P007: { descripcion: 'Agua purificada sin gas, botella de 1,5 litros.', codigoBarras: '7771100000713' },
  P008: { descripcion: 'Cerveza importada, botella de 355 ml. Se sirve con limón.', codigoBarras: '7501064100817' },
  P009: { descripcion: 'Maní tostado con sal, bolsa de 100 g.', codigoBarras: '7771200000911' },
  P010: { descripcion: 'Singani boliviano, botella de 1 litro para mesa.', codigoBarras: '7771300001017' },
  P011: { descripcion: 'Gaseosa sabor cola en lata de 350 ml.', codigoBarras: '7751271001117' },
  P012: { descripcion: 'Fernet con gaseosa cola y hielo, servido en vaso.' },
  P013: { descripcion: 'Una Paceña 620 ml más una bolsa de papas fritas.' },
};

/** Datos de contacto de prueba para clientes (solo se completan si están vacíos). */
const EXTRA_CLIENTE: Record<string, { correo?: string; tipo_documento?: 'CI' | 'NIT'; numero_documento?: string; notas?: string }> = {
  'Diego Sánchez': { correo: 'diego.sanchez@correo.com', notas: 'Juega pool los viernes en la noche.' },
  'Rolando M.': { correo: 'rolando.m@correo.com', tipo_documento: 'CI', numero_documento: '4587123', notas: 'Prefiere la mesa 3.' },
  'Club Los Tigres': { correo: 'clublostigres@correo.com', tipo_documento: 'NIT', numero_documento: '402331025', notas: 'Grupo de 6 a 8 personas, reserva los sábados.' },
  'Carla Mendoza': { correo: 'carla.mendoza@correo.com', tipo_documento: 'CI', numero_documento: '7812345', notas: 'Cliente frecuente de karaoke.' },
  'Jorge Vaca': { correo: 'jorge.vaca@correo.com', notas: 'Paga con QR.' },
  'Marcelo Rojas': { correo: 'marcelo.rojas@correo.com', tipo_documento: 'CI', numero_documento: '5123987', notas: 'Sin crédito: paga al contado.' },
  'Ana Gutiérrez': { correo: 'ana.gutierrez@correo.com', tipo_documento: 'CI', numero_documento: '8456123', notas: 'Juega snooker entre semana.' },
  'Liga Universitaria de Pool': { correo: 'liga.pool@correo.com', tipo_documento: 'NIT', numero_documento: '398765021', notas: 'Torneo interno el primer domingo del mes.' },
  'Eventos Santa Cruz SRL': { correo: 'reservas@eventossc.com', notas: 'Alquila la sala privada para eventos de empresa.' },
};

/** Dirección y correo de prueba para proveedores (solo se completan si están vacíos). */
const EXTRA_PROVEEDOR: Record<string, { direccion: string; correo: string }> = {
  '1020304050': { direccion: 'Av. Cristo Redentor 4.º anillo, Santa Cruz', correo: 'pedidos@distpacena.com' },
  '1007045021': { direccion: 'Parque Industrial Mz. 7, Santa Cruz', correo: 'preventa.norte@embol.com' },
  '2034567018': { direccion: 'Mercado Mutualista, pasillo 12, Santa Cruz', correo: 'snacksoriente@correo.com' },
  '3021987045': { direccion: 'Calle Sucre 345, centro, Santa Cruz', correo: 'ventas@labodega.com' },
};

/** Arma un `data` solo con los campos que hoy están vacíos en el registro. */
function soloVacios<T extends Record<string, unknown>>(actual: Record<string, unknown>, nuevos: T): Partial<T> {
  const data: Partial<T> = {};
  for (const [k, v] of Object.entries(nuevos)) {
    if (v !== undefined && (actual[k] === null || actual[k] === undefined || actual[k] === '')) {
      (data as Record<string, unknown>)[k] = v;
    }
  }
  return data;
}

type Tx = Prisma.TransactionClient;

async function asegurarArchivo(tx: Tx, organizacionId: string, ruta: string, mime = 'image/webp') {
  const hash = sha256(ruta);
  const existente = await tx.archivo.findFirst({ where: { organizacion_id: organizacionId, hash_sha256: hash } });
  if (existente) return existente;
  return tx.archivo.create({
    data: { organizacion_id: organizacionId, ruta, tipo_mime: mime, tamano_bytes: 0, hash_sha256: hash },
  });
}

async function asegurarRol(tx: Tx, organizacionId: string, nombre: string, valores: Record<string, string>) {
  let rol = await tx.rol.findFirst({ where: { organizacion_id: organizacionId, nombre } });
  if (!rol) {
    rol = await tx.rol.create({ data: { organizacion_id: organizacionId, nombre, es_sistema: true } });
  }
  const permisos = await tx.permiso.findMany();
  const idPermiso = new Map(permisos.map((p) => [p.codigo, p.id]));
  await tx.rolPermiso.createMany({
    data: Object.entries(valores)
      .filter(([codigo]) => idPermiso.has(codigo))
      .map(([codigo, valor]) => ({ rol_id: rol!.id, permiso_id: idPermiso.get(codigo)!, valor })),
    skipDuplicates: true,
  });
  return rol.id;
}

async function asegurarAdministradorEnTx(tx: Tx, organizacionId: string, sucursalId: string, rolDuenoId: string): Promise<string> {
  const hash = await argon2.hash(ADMIN_CLAVE, { type: argon2.argon2id });
  let admin = await tx.usuario.findFirst({ where: { organizacion_id: organizacionId, correo: ADMIN_CORREO } });
  if (admin) {
    admin = await tx.usuario.update({
      where: { id: admin.id },
      data: { hash_contrasena: hash, es_propietario: true, debe_cambiar_clave: false },
    });
  } else {
    const persona = await tx.persona.create({
      data: { organizacion_id: organizacionId, nombres: 'Administrador', apellidos: 'General' },
    });
    admin = await tx.usuario.create({
      data: {
        organizacion_id: organizacionId,
        persona_id: persona.id,
        correo: ADMIN_CORREO,
        hash_contrasena: hash,
        es_propietario: true,
        debe_cambiar_clave: false,
      },
    });
  }
  const existe = await tx.usuarioSucursal.findFirst({ where: { usuario_id: admin.id, sucursal_id: sucursalId } });
  if (!existe) {
    await tx.usuarioSucursal.create({ data: { usuario_id: admin.id, sucursal_id: sucursalId, rol_id: rolDuenoId } });
  }
  return admin.id;
}

async function asegurarTarifa(
  tx: Tx,
  sucursalId: string,
  def: (typeof TARIFAS_DEMO)[number],
) {
  const extra = 'paquete' in def ? def : undefined;
  let tarifa = await tx.tarifa.findFirst({ where: { sucursal_id: sucursalId, nombre: def.nombre } });
  if (!tarifa) {
    tarifa = await tx.tarifa.create({
      data: {
        sucursal_id: sucursalId,
        nombre: def.nombre,
        modalidad: extra ? 'PAQUETE' : 'POR_HORA',
        minutos_bloque: 15,
        minutos_tolerancia: 5,
        minutos_minimo: 30,
        redondeo: '0.50',
        precio_paquete: extra ? String(extra.paquete) : null,
        minutos_paquete: extra?.minutosPaquete ?? null,
      },
    });
    await tx.tarifaFranja.createMany({
      data: [
        { tarifa_id: tarifa.id, nombre: 'Día', dias_semana: todosLosDias, hora_inicio: hora('09:00'), hora_fin: hora('18:00'), precio_hora: String(def.dia) },
        { tarifa_id: tarifa.id, nombre: 'Noche', dias_semana: todosLosDias, hora_inicio: hora('18:00'), hora_fin: hora('09:00'), precio_hora: String(def.noche) },
      ],
    });
  }
  const aplicada: TarifaAplicada = {
    modalidad: extra ? 'PAQUETE' : 'POR_HORA',
    minutosBloque: 15,
    minutosTolerancia: 5,
    minutosMinimo: 30,
    redondeo: 0.5,
    precioPaquete: extra?.paquete ?? null,
    minutosPaquete: extra?.minutosPaquete ?? null,
    cruceFranja: 'PRORRATEO',
    zonaHoraria: ZONA,
    franjas: [
      { nombre: 'Día', diasSemana: todosLosDias, horaInicio: '09:00', horaFin: '18:00', precioHora: def.dia },
      { nombre: 'Noche', diasSemana: todosLosDias, horaInicio: '18:00', horaFin: '09:00', precioHora: def.noche },
    ],
  };
  return { id: tarifa.id, aplicada };
}

export async function mostrarConteos(): Promise<void> {
  const org = await db.organizacion.findFirst({ where: { nombre_comercial: ORG_NOMBRE } });
  const sucursal = org
    ? await db.sucursal.findFirst({ where: { organizacion_id: org.id, codigo: SUCURSAL_CODIGO, eliminado_en: null } })
    : null;

  const [
    organizaciones,
    sucursales,
    usuarios,
    productos,
    proveedores,
    clientes,
    tarifas,
    zonas,
    tiposMesa,
    mesas,
    cuentas,
  ] = await Promise.all([
    db.organizacion.count({ where: { nombre_comercial: ORG_NOMBRE } }),
    org ? db.sucursal.count({ where: { organizacion_id: org.id, eliminado_en: null } }) : 0,
    org ? db.usuario.count({ where: { organizacion_id: org.id } }) : 0,
    sucursal ? db.producto.count({ where: { sucursal_id: sucursal.id, eliminado_en: null } }) : 0,
    sucursal ? db.proveedor.count({ where: { sucursal_id: sucursal.id, eliminado_en: null } }) : 0,
    sucursal ? db.cliente.count({ where: { sucursal_id: sucursal.id, eliminado_en: null } }) : 0,
    sucursal ? db.tarifa.count({ where: { sucursal_id: sucursal.id } }) : 0,
    sucursal ? db.zona.count({ where: { sucursal_id: sucursal.id } }) : 0,
    org ? db.tipoMesa.count({ where: { organizacion_id: org.id } }) : 0,
    sucursal ? db.mesa.count({ where: { sucursal_id: sucursal.id } }) : 0,
    sucursal ? db.cuenta.count({ where: { sucursal_id: sucursal.id } }) : 0,
  ]);

  console.log('--- Conteos (entorno de pruebas) ---');
  console.log(`organizaciones: ${organizaciones}`);
  console.log(`sucursales:     ${sucursales}`);
  console.log(`usuarios:       ${usuarios}`);
  console.log(`productos:      ${productos}`);
  console.log(`proveedores:    ${proveedores}`);
  console.log(`clientes:       ${clientes}`);
  console.log(`tarifas:        ${tarifas}`);
  console.log(`zonas:          ${zonas}`);
  console.log(`tipos de mesa:  ${tiposMesa}`);
  console.log(`mesas:          ${mesas}`);
  console.log(`cuentas:        ${cuentas}`);
}

async function sembrarOrganizacion(): Promise<void> {
  const permisos = await db.permiso.count();
  if (permisos < PERMISOS.length) {
    throw new Error('Falta la semilla de catálogos: pnpm --filter @taco/backend db:semilla');
  }

  await db.$transaction(
    async (tx) => {
      let org = await tx.organizacion.findFirst({ where: { nombre_comercial: ORG_NOMBRE } });
      if (!org) {
        org = await tx.organizacion.create({
          data: {
            nombre_comercial: ORG_NOMBRE,
            razon_social: 'Billar El Junte S.R.L.',
            nit: '1031567020',
            telefono: '3 336-4521',
            zona_horaria: ZONA,
          },
        });
      }

      const rolesConPermisos = { ...ROLES_INICIALES, Barra: ROL_BARRA };
      const rolesCreados: Record<string, string> = {};
      for (const [nombre, valores] of Object.entries(rolesConPermisos)) {
        rolesCreados[nombre] = await asegurarRol(tx, org.id, nombre, valores);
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
        await tx.metodoPago.upsert({
          where: { organizacion_id_codigo: { organizacion_id: org.id, codigo } },
          update: { nombre, afecta_efectivo: efectivo, requiere_conciliacion: conciliar, requiere_referencia: conciliar, orden: i },
          create: {
            organizacion_id: org.id,
            codigo,
            nombre,
            afecta_efectivo: efectivo,
            requiere_conciliacion: conciliar,
            requiere_referencia: conciliar,
            orden: i,
          },
        });
      }

      const motivos = [
        { tipo: 'GASTO_MENOR' as const, nombre: 'Hielo', monto: '100' },
        { tipo: 'GASTO_MENOR' as const, nombre: 'Limpieza', monto: '100' },
        { tipo: 'GASTO_MENOR' as const, nombre: 'Transporte', monto: '100' },
        { tipo: 'ADELANTO' as const, nombre: 'Sueldo del día', monto: '150' },
        { tipo: 'PAGO_PROVEEDOR' as const, nombre: 'Pago a proveedor' },
        { tipo: 'INGRESO_DUENO' as const, nombre: 'Cambio del dueño' },
        { tipo: 'SANGRIA_SALIDA' as const, nombre: 'Sangría a caja fuerte' },
        { tipo: 'SANGRIA_ENTRADA' as const, nombre: 'Entrada de sangría' },
      ];
      for (const m of motivos) {
        const existe = await tx.motivoMovimiento.findFirst({
          where: { organizacion_id: org.id, tipo: m.tipo, nombre: m.nombre },
        });
        if (!existe) {
          await tx.motivoMovimiento.create({
            data: {
              organizacion_id: org.id,
              tipo: m.tipo,
              nombre: m.nombre,
              monto_requiere_autorizacion: 'monto' in m ? m.monto : undefined,
            },
          });
        }
      }

      const tipos: Record<string, string> = {};
      for (const [codigo, nombre, cobra] of [
        ['POOL', 'Pool', true],
        ['SNOOKER', 'Snooker', true],
        ['CARAMBOLA', 'Carambola', true],
        ['CARTAS', 'Cartas', true],
        ['SALA', 'Sala privada', true],
        ['KARAOKE', 'Karaoke', true],
        ['CONSUMO', 'Consumo', false],
      ] as const) {
        const tipo = await tx.tipoMesa.upsert({
          where: { organizacion_id_codigo: { organizacion_id: org.id, codigo } },
          update: { nombre, cobra_tiempo: cobra },
          create: { organizacion_id: org.id, codigo, nombre, cobra_tiempo: cobra },
        });
        tipos[codigo] = tipo.id;
      }

      const imgSucursal = await asegurarArchivo(tx, org.id, '/demo/sucursales/centro.webp');
      let sucursal = await tx.sucursal.findFirst({
        where: { organizacion_id: org.id, codigo: SUCURSAL_CODIGO, eliminado_en: null },
      });
      if (!sucursal) {
        sucursal = await tx.sucursal.create({
          data: {
            organizacion_id: org.id,
            codigo: SUCURSAL_CODIGO,
            nombre: 'Sucursal Centro',
            direccion: 'Av. Cañoto 455',
            ciudad: 'Santa Cruz',
            telefono: '3 336-4521',
            zona_horaria: ZONA,
            imagen_id: imgSucursal.id,
          },
        });
      } else if (!sucursal.imagen_id) {
        await tx.sucursal.update({ where: { id: sucursal.id }, data: { imagen_id: imgSucursal.id } });
      }

      await tx.parametroSucursal.upsert({
        where: { sucursal_id_clave: { sucursal_id: sucursal.id, clave: PARAMETRO_MINUTOS_CORTESIA } },
        update: { valor: 0 },
        create: { sucursal_id: sucursal.id, clave: PARAMETRO_MINUTOS_CORTESIA, valor: 0 },
      });

      for (const [i, nombreZona] of ZONAS_DEMO.entries()) {
        const z = await tx.zona.findFirst({ where: { sucursal_id: sucursal.id, nombre: nombreZona } });
        if (!z) {
          await tx.zona.create({ data: { sucursal_id: sucursal.id, nombre: nombreZona, orden: i } });
        }
      }

      for (const def of TARIFAS_DEMO) {
        await asegurarTarifa(tx, sucursal.id, def);
      }

      await tx.caja.upsert({
        where: { sucursal_id_codigo: { sucursal_id: sucursal.id, codigo: '099' } },
        update: { nombre: 'Caja principal', tipo: 'MOSTRADOR', fondo_estandar: '200' },
        create: { sucursal_id: sucursal.id, codigo: '099', nombre: 'Caja principal', tipo: 'MOSTRADOR', fondo_estandar: '200' },
      });
      await tx.caja.upsert({
        where: { sucursal_id_codigo: { sucursal_id: sucursal.id, codigo: 'CF' } },
        update: { nombre: 'Caja fuerte', tipo: 'TESORERIA' },
        create: { sucursal_id: sucursal.id, codigo: 'CF', nombre: 'Caja fuerte', tipo: 'TESORERIA' },
      });

      const cuentaQr = await tx.cuentaBancaria.findFirst({
        where: { sucursal_id: sucursal.id, banco: 'Banco de demostración' },
      });
      if (!cuentaQr) {
        await tx.cuentaBancaria.create({
          data: {
            sucursal_id: sucursal.id,
            banco: 'Banco de demostración',
            numero_enmascarado: '****4521',
            titular: 'Billar El Junte S.R.L.',
            uso: 'QR',
          },
        });
      }

      await tx.configuracionTicket.upsert({
        where: { sucursal_id: sucursal.id },
        update: { nombre_negocio: 'BILLAR EL JUNTE', pie: 'Este ticket no es factura. ¡Gracias por su visita!' },
        create: {
          sucursal_id: sucursal.id,
          nombre_negocio: 'BILLAR EL JUNTE',
          pie: 'Este ticket no es factura. ¡Gracias por su visita!',
        },
      });

      for (const tipo of ['CUENTA', 'TICKET', 'TURNO', 'COMPRA'] as const) {
        await tx.correlativo.upsert({
          where: { sucursal_id_tipo: { sucursal_id: sucursal.id, tipo } },
          update: {},
          create: { sucursal_id: sucursal.id, tipo, ultimo_numero: 0 },
        });
      }

      const adminId = await asegurarAdministradorEnTx(tx, org.id, sucursal.id, rolesCreados['Dueño']!);

      const unidades = await tx.unidadMedida.findMany();
      const und = (c: string) => unidades.find((u) => u.codigo === c)!.id;

      const cats: Record<string, string> = {};
      for (const [i, c] of ['Cervezas', 'Gaseosas', 'Tragos', 'Cigarrillos', 'Snacks', 'Combos'].entries()) {
        let cat = await tx.categoriaProducto.findFirst({ where: { sucursal_id: sucursal.id, nombre: c, eliminado_en: null } });
        if (!cat) {
          cat = await tx.categoriaProducto.create({ data: { sucursal_id: sucursal.id, nombre: c, orden: i } });
        }
        cats[c] = cat.id;
      }

      const productos: Record<string, { id: string; precio: number; costo: number; controla: boolean; stock: number }> = {};

      for (const [codigo, nombre, cat, precio, costo, stock, minimo, foto, unidad] of DEFS_PROD) {
        const preparado = stock === 0;
        const vaABarra = false; // La pantalla de barra se retiró del sistema
        const img = await asegurarArchivo(tx, org.id, `/demo/productos/${foto}.webp`);

        let p = await tx.producto.findFirst({ where: { sucursal_id: sucursal.id, codigo, eliminado_en: null } });
        if (!p) {
          p = await tx.producto.create({
            data: {
              sucursal_id: sucursal.id,
              categoria_id: cats[cat]!,
              unidad_medida_id: und(unidad),
              codigo,
              nombre,
              imagen_id: img.id,
              tipo: preparado ? 'PREPARADO' : 'SIMPLE',
              precio_venta: String(precio),
              costo_promedio: String(costo),
              controla_stock: !preparado,
              va_a_barra: vaABarra,
              stock_actual: String(stock),
              stock_minimo: String(minimo),
            },
          });
        } else {
          p = await tx.producto.update({
            where: { id: p.id },
            data: {
              nombre,
              imagen_id: img.id,
              precio_venta: String(precio),
              costo_promedio: String(costo),
              va_a_barra: vaABarra,
              stock_minimo: String(minimo),
            },
          });
        }

        const extra = EXTRA_PROD[codigo];
        if (extra) {
          const data = soloVacios(p, { descripcion: extra.descripcion, codigo_barras: extra.codigoBarras });
          if (Object.keys(data).length) p = await tx.producto.update({ where: { id: p.id }, data });
        }

        productos[codigo] = { id: p.id, precio, costo, controla: !preparado, stock };

        if (!preparado) {
          const movimiento = await tx.movimientoInventario.findFirst({
            where: { sucursal_id: sucursal.id, producto_id: p.id, motivo: MOTIVO_STOCK_INICIAL },
          });
          if (!movimiento) {
            await tx.movimientoInventario.create({
              data: {
                sucursal_id: sucursal.id,
                producto_id: p.id,
                tipo: 'AJUSTE_ENTRADA',
                cantidad: String(stock),
                costo_unitario: String(costo),
                saldo_resultante: String(stock),
                motivo: MOTIVO_STOCK_INICIAL,
                usuario_id: adminId,
              },
            });
          }
        }
      }

      const p005 = productos.P005!;
      const pres = await tx.presentacion.findFirst({ where: { producto_id: p005.id, nombre: 'Cajetilla x20' } });
      if (!pres) {
        await tx.presentacion.create({ data: { producto_id: p005.id, nombre: 'Cajetilla x20', factor: '20' } });
      }

      let combo = await tx.producto.findFirst({ where: { sucursal_id: sucursal.id, codigo: 'P013', eliminado_en: null } });
      if (!combo) {
        combo = await tx.producto.create({
          data: {
            sucursal_id: sucursal.id,
            categoria_id: cats['Combos']!,
            unidad_medida_id: und('UND'),
            codigo: 'P013',
            nombre: 'Combo cerveza y papas',
            tipo: 'COMBO',
            precio_venta: '25',
            costo_promedio: '18.75',
            controla_stock: false,
            va_a_barra: false,
            stock_actual: '0',
            stock_minimo: '0',
          },
        });
      }
      {
        const imgCombo = await asegurarArchivo(tx, org.id, '/demo/productos/combo-cerveza-papas.webp');
        const data = soloVacios(combo, { imagen_id: imgCombo.id, descripcion: EXTRA_PROD.P013!.descripcion });
        if (Object.keys(data).length) combo = await tx.producto.update({ where: { id: combo.id }, data });
      }
      productos.P013 = { id: combo.id, precio: 25, costo: 18.75, controla: false, stock: 0 };

      await tx.componenteProducto.createMany({
        data: [
          { producto_id: combo.id, componente_id: productos.P001!.id, cantidad: '1' },
          { producto_id: combo.id, componente_id: productos.P006!.id, cantidad: '1' },
        ],
        skipDuplicates: true,
      });

      for (const pv of PROVEEDORES_PRUEBAS) {
        let proveedor = await tx.proveedor.findFirst({
          where: { sucursal_id: sucursal.id, nit: pv.nit, eliminado_en: null },
        });
        if (!proveedor) {
          proveedor = await tx.proveedor.create({
            data: {
              sucursal_id: sucursal.id,
              razon_social: pv.razon_social,
              nit: pv.nit,
              contacto: pv.contacto,
              telefono: pv.telefono,
              dias_credito: pv.dias_credito,
            },
          });
        }
        const extraProv = EXTRA_PROVEEDOR[pv.nit];
        if (extraProv) {
          const data = soloVacios(proveedor, extraProv);
          if (Object.keys(data).length) await tx.proveedor.update({ where: { id: proveedor.id }, data });
        }
        for (const [codigo, costo] of pv.productos) {
          const producto = productos[codigo];
          if (!producto) continue;
          await tx.proveedorProducto.upsert({
            where: { proveedor_id_producto_id: { proveedor_id: proveedor.id, producto_id: producto.id } },
            update: { costo_referencial: costo },
            create: { proveedor_id: proveedor.id, producto_id: producto.id, costo_referencial: costo },
          });
        }
      }

      for (const c of CLIENTES_DEMO) {
        const existe = await tx.cliente.findFirst({
          where: { sucursal_id: sucursal.id, nombre: c.nombre, telefono: c.telefono ?? null, eliminado_en: null },
        });
        const extraCli = EXTRA_CLIENTE[c.nombre] ?? {};
        if (existe) {
          const data = soloVacios(existe, extraCli);
          // El documento va en pareja: solo si faltan los dos
          if (existe.numero_documento) {
            delete data.tipo_documento;
            delete data.numero_documento;
          }
          if (Object.keys(data).length) await tx.cliente.update({ where: { id: existe.id }, data });
        }
        if (!existe) {
          await tx.cliente.create({
            data: {
              sucursal_id: sucursal.id,
              tipo: 'tipo' in c ? c.tipo : 'PERSONA',
              nombre: c.nombre,
              telefono: c.telefono,
              tipo_documento: 'tipo_documento' in c ? c.tipo_documento : undefined,
              numero_documento: 'numero_documento' in c ? c.numero_documento : undefined,
              razon_social: 'razon_social' in c ? c.razon_social : undefined,
              limite_credito: c.limite_credito,
              correo: extraCli.correo,
              notas: extraCli.notas,
              ...('numero_documento' in c
                ? {}
                : { tipo_documento: extraCli.tipo_documento, numero_documento: extraCli.numero_documento }),
            },
          });
        }
      }

      const plan = await tx.plan.upsert({
        where: { codigo: 'DEMO' },
        update: {},
        create: { codigo: 'DEMO', nombre: 'Demostración', max_sucursales: 5, max_mesas: 60, max_usuarios: 30, precio_mensual: '0' },
      });
      const suscripcion = await tx.suscripcion.findFirst({ where: { organizacion_id: org.id, plan_id: plan.id } });
      if (!suscripcion) {
        const ahora = new Date();
        await tx.suscripcion.create({
          data: {
            organizacion_id: org.id,
            plan_id: plan.id,
            inicia_en: ahora,
            vence_en: new Date(ahora.getTime() + 365 * 86_400_000),
            estado: 'PRUEBA',
          },
        });
      }

      void tipos;
      void rolesCreados;
    },
    { timeout: 120_000 },
  );
}

async function main(): Promise<void> {
  await sembrarOrganizacion();
  console.log(`Administrador listo: ${ADMIN_CORREO} (Dueño en Sucursal Centro).`);
  await mostrarConteos();
  console.log('Semilla de pruebas aplicada (idempotente).');
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());