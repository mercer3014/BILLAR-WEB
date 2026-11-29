import { PERMISOS, type TipoValorPermiso } from '../constants/permisos.js';

/**
 * Valores que admite cada permiso y comparación entre ellos. Nadie puede dar a otro
 * (ni administrar a quien ya tenga) más de lo que él mismo tiene.
 */

const SIN_LIMITE = 'SIN_LIMITE';
const MAX_LIMITE_MONTO = 9_999_999.99;

const tipoDe = (codigo: string): TipoValorPermiso | null => PERMISOS.find((p) => p.codigo === codigo)?.tipo ?? null;

const esNumero = (valor: string) => /^\d+(\.\d{1,2})?$/.test(valor);

/** Un valor mal escrito en un límite equivaldría a "sin límite": solo se aceptan estos. */
export function valorPermisoValido(codigo: string, valor: string): boolean {
  switch (tipoDe(codigo)) {
    case 'BOOLEANO':
      return valor === 'true';
    case 'PORCENTAJE':
      return valor === SIN_LIMITE || (esNumero(valor) && Number(valor) <= 100);
    case 'MONTO':
      return valor === SIN_LIMITE || (esNumero(valor) && Number(valor) <= MAX_LIMITE_MONTO);
    case 'ALCANCE':
      return valor === 'SUCURSAL' || valor === 'TODAS';
    default:
      return false;
  }
}

const concedido = (valor: string | undefined): valor is string =>
  valor !== undefined && valor !== '' && valor.toLowerCase() !== 'false';

/** ¿Con `propio` se tiene al menos todo lo que da `pedido`? */
function cubre(tipo: TipoValorPermiso, propio: string, pedido: string): boolean {
  if (tipo === 'BOOLEANO') return true;
  if (tipo === 'ALCANCE') return propio === 'TODAS' || pedido === 'SUCURSAL';
  if (propio === 'true' || propio === SIN_LIMITE) return true;
  if (!esNumero(propio) || !esNumero(pedido)) return false;
  return Number(propio) >= Number(pedido);
}

/** Códigos de `pedidos` que quien tiene `propios` no posee o posee con un límite menor. */
export function permisosExcedidos(propios: Record<string, string>, pedidos: Record<string, string>): string[] {
  return Object.entries(pedidos)
    .filter(([codigo, valor]) => {
      if (!concedido(valor)) return false;
      const propio = propios[codigo];
      const tipo = tipoDe(codigo);
      return !tipo || !concedido(propio) || !cubre(tipo, propio, valor);
    })
    .map(([codigo]) => codigo);
}
