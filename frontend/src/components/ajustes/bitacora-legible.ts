import { formatoBs } from '@/utils/formato';
import { formatoFechaHora } from '@/utils/fecha';

/**
 * Traduce los códigos técnicos de la bitácora (módulo, acción, entidad, campos JSON) a palabras
 * que entiende el dueño. Lo que no está en los diccionarios se convierte igual a texto legible.
 */

const MODULOS: Record<string, string> = {
  auth: 'Ingreso al sistema',
  barra: 'Barra',
  caja: 'Caja',
  clientes: 'Clientes',
  compras: 'Compras',
  cuentas: 'Cuentas',
  dispositivos: 'Dispositivos',
  inventario: 'Inventario',
  mermas: 'Mermas',
  mesas: 'Mesas',
  productos: 'Productos',
  proveedores: 'Proveedores',
  reservas: 'Reservas',
  roles: 'Roles y permisos',
  salon: 'Salón',
  sucursales: 'Sucursales',
  tarifas: 'Tarifas',
  ticket: 'Ticket',
  usuarios: 'Usuarios',
  ventas: 'Ventas',
  zonas: 'Zonas',
};

const ACCIONES: Record<string, string> = {
  abrir_jornada: 'Abrió la jornada',
  abrir_mesa: 'Abrió una mesa',
  abrir_turno: 'Abrió la caja',
  actualizar: 'Modificó',
  agregar_item: 'Agregó un producto',
  ajustar: 'Ajustó',
  anular: 'Anuló',
  anular_compra: 'Anuló una compra',
  anular_item: 'Quitó un producto',
  arqueo: 'Contó la caja',
  asignacion: 'Cambió la asignación',
  bloqueo: 'Bloqueó',
  cambiar_clave: 'Cambió su contraseña',
  cambiar_pin: 'Cambió su PIN',
  cambio_clave_rechazado: 'Cambio de contraseña rechazado',
  cambio_sucursal: 'Cambió de sucursal',
  cancelar: 'Canceló',
  cerrar_jornada: 'Cerró la jornada',
  cerrar_turno: 'Cerró la caja',
  cobrar: 'Cobró',
  cobrar_fiado: 'Cobró una deuda',
  contar: 'Contó el inventario',
  crear: 'Creó',
  crear_categoria: 'Creó una categoría',
  crear_producto: 'Creó un producto',
  crear_proveedor: 'Creó un proveedor',
  desactivar: 'Desactivó',
  desbloquear: 'Desbloqueó',
  descuento: 'Aplicó un descuento',
  dividir: 'Dividió una cuenta',
  editar: 'Modificó',
  editar_categoria: 'Modificó una categoría',
  editar_producto: 'Modificó un producto',
  editar_proveedor: 'Modificó un proveedor',
  eliminar: 'Eliminó',
  eliminar_categoria: 'Eliminó una categoría',
  eliminar_producto: 'Eliminó un producto',
  eliminar_proveedor: 'Eliminó un proveedor',
  entregado: 'Marcó como entregado',
  extender_tiempo: 'Extendió el tiempo',
  forzar_cambio_clave: 'Pidió cambiar la contraseña',
  guardar: 'Guardó cambios',
  imprimir_ticket: 'Imprimió un ticket',
  ingreso: 'Entró al sistema',
  ingreso_fallido: 'Intento de ingreso fallido',
  listo: 'Marcó como listo',
  merma: 'Registró una merma',
  ordenar: 'Cambió el orden',
  pausar: 'Pausó una mesa',
  reanudar: 'Reanudó una mesa',
  registrar: 'Registró',
  registrar_compra: 'Registró una compra',
  reimprimir_ticket: 'Reimprimió un ticket',
  revocar: 'Quitó el acceso',
  salida: 'Salió del sistema',
  salida_rechazada: 'Salida rechazada',
  todo_listo: 'Marcó todo como listo',
  traspasar: 'Pasó a otra mesa',
};

const ENTIDADES: Record<string, string> = {
  arqueo: 'Conteo de caja',
  categoria_producto: 'Categoría',
  cliente: 'Cliente',
  compra: 'Compra',
  comprobante: 'Ticket',
  configuracion_ticket: 'Configuración del ticket',
  conteo_inventario: 'Conteo de inventario',
  cuenta: 'Cuenta',
  dispositivo: 'Dispositivo',
  item_cuenta: 'Producto de una cuenta',
  jornada: 'Jornada',
  mesa: 'Mesa',
  movimiento_caja: 'Movimiento de caja',
  organizacion: 'Negocio',
  pago: 'Pago',
  producto: 'Producto',
  proveedor: 'Proveedor',
  reserva: 'Reserva',
  rol: 'Rol',
  sesion: 'Sesión',
  sesion_mesa: 'Partida de mesa',
  sucursal: 'Sucursal',
  tarifa: 'Tarifa',
  tipo_mesa: 'Tipo de mesa',
  turno_caja: 'Turno de caja',
  usuario: 'Usuario',
  usuario_sucursal: 'Acceso a sucursal',
  zona: 'Zona',
};

/** Nombres de los datos que se guardan en el antes y el después. */
const CAMPOS: Record<string, string> = {
  abrirGaveta: 'Abrir la gaveta al cobrar',
  anchoPapel: 'Ancho del papel',
  apellidos: 'Apellidos',
  cambio: 'Cambio',
  cantidad: 'Cantidad',
  codigo: 'Código',
  contado: 'Contado',
  correo: 'Correo',
  costo: 'Costo',
  descripcion: 'Descripción',
  descuento: 'Descuento',
  diferencia: 'Diferencia',
  direccion: 'Dirección',
  encabezado: 'Texto de arriba',
  esperado: 'Esperado',
  esperadoEfectivo: 'Efectivo esperado',
  estado: 'Estado',
  fecha: 'Fecha',
  fondo: 'Fondo inicial',
  imprimirAlCobrar: 'Imprimir al cobrar',
  items: 'Productos',
  metodo: 'Método de pago',
  minutos: 'Minutos',
  modalidad: 'Modalidad',
  monto: 'Monto',
  montoEsperado: 'Monto esperado',
  mostrarCajero: 'Imprimir cajero',
  mostrarCliente: 'Imprimir cliente',
  mostrarDocumento: 'Imprimir NIT',
  mostrarLogo: 'Imprimir logo',
  mostrarMesa: 'Imprimir mesa',
  mostrarTiempo: 'Imprimir detalle de tiempo',
  motivo: 'Motivo',
  nombre: 'Nombre',
  nombreImpresora: 'Impresora',
  nombreNegocio: 'Nombre del negocio',
  nombres: 'Nombres',
  numero: 'Número',
  pie: 'Texto de abajo',
  precio: 'Precio',
  precioVenta: 'Precio de venta',
  referencia: 'Referencia',
  saldo: 'Saldo',
  stock: 'Stock',
  subtotal: 'Subtotal',
  telefono: 'Teléfono',
  tipo: 'Tipo',
  total: 'Total',
  totalNueva: 'Total de la cuenta nueva',
  totalOriginal: 'Total de la cuenta original',
};

/** Valores en mayúsculas (estados, tipos) con un nombre más claro que el código. */
const VALORES: Record<string, string> = {
  EGRESO: 'Gasto o pago',
  INGRESO: 'Efectivo agregado',
  SANGRIA: 'Retiro a caja fuerte',
  MM58: '58 mm',
  MM80: '80 mm',
};

const ES_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ES_FECHA_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const CAMPO_DINERO = /(monto|total|subtotal|saldo|precio|cambio|esperado|contado|diferencia|fondo|descuento|costo|recibido|deuda|importe)/i;

/** «totalNueva», «tipo_valor» → «Total nueva», «Tipo valor». */
function humanizar(codigo: string): string {
  const texto = codigo
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_.-]+/g, ' ')
    .trim()
    .toLowerCase();
  return texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : codigo;
}

export const nombreModulo = (codigo: string) => MODULOS[codigo] ?? humanizar(codigo);
export const nombreAccion = (codigo: string) => ACCIONES[codigo] ?? humanizar(codigo);
export const nombreEntidad = (codigo: string) => ENTIDADES[codigo] ?? humanizar(codigo);
export const nombreCampo = (codigo: string) => CAMPOS[codigo] ?? humanizar(codigo);

/** Tono de la acción: rojo para lo que anula, borra o falla; neutro para lo demás. */
export function tonoAccion(accion: string): 'peligro' | 'normal' {
  return /(anular|eliminar|revocar|bloqueo|fallido|rechazad|cancelar|desactivar|merma)/.test(accion) ? 'peligro' : 'normal';
}

/** Un campo que solo guarda un id interno: no le dice nada al dueño. */
function esReferencia(clave: string, valor: unknown): boolean {
  return /(^id$|Id$|_id$)/.test(clave) || (typeof valor === 'string' && ES_UUID.test(valor));
}

/** Valor de un campo en palabras: Sí/No, Bs, fechas en la hora del local, estados legibles. */
export function valorLegible(clave: string, valor: unknown, zona?: string): string {
  if (valor === null || valor === undefined || valor === '') return '—';
  if (typeof valor === 'boolean') return valor ? 'Sí' : 'No';
  if (typeof valor === 'number') return CAMPO_DINERO.test(clave) ? formatoBs(valor) : valor.toLocaleString('es-BO');
  if (typeof valor === 'string') {
    if (ES_FECHA_ISO.test(valor) && !Number.isNaN(Date.parse(valor))) return formatoFechaHora(valor, zona);
    if (CAMPO_DINERO.test(clave) && /^-?\d+(\.\d+)?$/.test(valor)) return formatoBs(Number(valor));
    if (VALORES[valor]) return VALORES[valor];
    if (/^[A-Z][A-Z0-9_]+$/.test(valor)) return humanizar(valor);
    return valor;
  }
  if (Array.isArray(valor)) {
    if (valor.length === 0) return '—';
    return valor.map((v) => valorLegible(clave, v, zona)).join('\n');
  }
  if (typeof valor === 'object') {
    // Un objeto dentro de una lista (p. ej. un producto vendido): «Cantidad: 2 · Precio: Bs 18,00»
    const partes = Object.entries(valor as Record<string, unknown>)
      .filter(([k, v]) => !esReferencia(k, v))
      .map(([k, v]) => `${nombreCampo(k)}: ${valorLegible(k, v, zona)}`);
    return partes.length ? partes.join(' · ') : '(registro interno)';
  }
  return String(valor);
}

export interface FilaCambio {
  clave: string;
  campo: string;
  antes: string;
  despues: string;
  cambio: boolean;
}

function comoObjeto(valor: unknown): Record<string, unknown> {
  return valor && typeof valor === 'object' && !Array.isArray(valor) ? (valor as Record<string, unknown>) : {};
}

/** Aplana un nivel de objetos anidados: { persona: { nombres } } → «Persona · Nombres». */
function aplanar(obj: Record<string, unknown>, prefijo = ''): Record<string, unknown> {
  const plano: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    const clave = prefijo ? `${prefijo}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v) && !prefijo) Object.assign(plano, aplanar(v as Record<string, unknown>, clave));
    else plano[clave] = v;
  }
  return plano;
}

/**
 * El antes y el después campo por campo, en palabras. Los ids internos se separan aparte
 * (`referencias`) para no ensuciar la tabla.
 */
export function cambiosLegibles(
  antes: unknown,
  despues: unknown,
  zona?: string,
): { filas: FilaCambio[]; referencias: Array<{ campo: string; valor: string }> } {
  const a = aplanar(comoObjeto(antes));
  const d = aplanar(comoObjeto(despues));
  const claves = [...new Set([...Object.keys(a), ...Object.keys(d)])];
  const filas: FilaCambio[] = [];
  const referencias: Array<{ campo: string; valor: string }> = [];
  for (const clave of claves) {
    const ultima = clave.split('.').at(-1) ?? clave;
    const campo = clave.split('.').map(nombreCampo).join(' · ');
    const va = a[clave];
    const vd = d[clave];
    if (esReferencia(ultima, vd ?? va)) {
      referencias.push({ campo, valor: String(vd ?? va) });
      continue;
    }
    const textoAntes = valorLegible(ultima, va, zona);
    const textoDespues = valorLegible(ultima, vd, zona);
    filas.push({ clave, campo, antes: textoAntes, despues: textoDespues, cambio: textoAntes !== textoDespues });
  }
  return { filas, referencias };
}

/** «Mozilla/5.0 (Windows NT 10.0…) Chrome/140» → «Chrome en Windows». */
export function dispositivoLegible(agente: string | null): string | null {
  if (!agente) return null;
  const navegador = /Edg\//.test(agente)
    ? 'Edge'
    : /OPR\//.test(agente)
      ? 'Opera'
      : /Firefox\//.test(agente)
        ? 'Firefox'
        : /Chrome\//.test(agente)
          ? 'Chrome'
          : /Safari\//.test(agente)
            ? 'Safari'
            : null;
  const sistema = /Android/.test(agente)
    ? 'Android'
    : /iPhone|iPad/.test(agente)
      ? 'iPhone o iPad'
      : /Windows/.test(agente)
        ? 'Windows'
        : /Mac OS X|Macintosh/.test(agente)
          ? 'Mac'
          : /Linux/.test(agente)
            ? 'Linux'
            : null;
  if (navegador && sistema) return `${navegador} en ${sistema}`;
  return navegador ?? sistema ?? agente.slice(0, 60);
}

/** IP local en palabras. */
export function ipLegible(ip: string | null): string | null {
  if (!ip) return null;
  if (ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1') return 'Este mismo equipo';
  return ip.replace(/^::ffff:/, '');
}
