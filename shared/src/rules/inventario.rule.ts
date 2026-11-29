/**
 * Costo promedio y recetas, en enteros (sin float).
 * El stock se trabaja con 3 decimales y el costo con 4, como en la base.
 */

const ESCALA_STOCK = 3;
const ESCALA_COSTO = 4;

function aEscala(valor: string, escala: number): bigint {
  const limpio = valor.trim().replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(limpio)) throw new Error('Decimal inválido');
  const negativo = limpio.startsWith('-');
  const [entero, frac = ''] = limpio.replace('-', '').split('.');
  const fracAjustada = (frac + '0'.repeat(escala)).slice(0, escala);
  const n = BigInt(entero || '0') * 10n ** BigInt(escala) + BigInt(fracAjustada || '0');
  return negativo ? -n : n;
}

function desdeEscala(valor: bigint, escala: number): string {
  const negativo = valor < 0n;
  const abs = negativo ? -valor : valor;
  const base = 10n ** BigInt(escala);
  const entero = abs / base;
  const frac = (abs % base).toString().padStart(escala, '0');
  return `${negativo ? '-' : ''}${entero.toString()}.${frac}`;
}

/** División con redondeo half-up (el .5 sube), para costos positivos. */
function dividirRedondeado(numerador: bigint, denominador: bigint): bigint {
  if (denominador <= 0n) throw new Error('El divisor debe ser positivo');
  const negativo = numerador < 0n;
  const num = negativo ? -numerador : numerador;
  const cociente = num / denominador;
  const resto = num % denominador;
  const redondeado = resto * 2n >= denominador ? cociente + 1n : cociente;
  return negativo ? -redondeado : redondeado;
}

export interface SaldoCosto {
  stock: string;
  costo: string;
}

/**
 * Costo promedio ponderado después de una entrada.
 * Si no había stock, el costo nuevo es el de la entrada.
 */
export function costoTrasEntrada(
  stockActual: string,
  costoActual: string,
  cantidadEntrada: string,
  costoEntrada: string,
): SaldoCosto {
  const stock = aEscala(stockActual, ESCALA_STOCK);
  const costo = aEscala(costoActual, ESCALA_COSTO);
  const cantidad = aEscala(cantidadEntrada, ESCALA_STOCK);
  const costoNuevo = aEscala(costoEntrada, ESCALA_COSTO);
  if (cantidad <= 0n) throw new Error('La cantidad de entrada debe ser positiva');
  const nuevoStock = stock + cantidad;
  const nuevoCosto =
    stock <= 0n ? costoNuevo : dividirRedondeado(stock * costo + cantidad * costoNuevo, nuevoStock);
  return { stock: desdeEscala(nuevoStock, ESCALA_STOCK), costo: desdeEscala(nuevoCosto, ESCALA_COSTO) };
}

/**
 * Revierte una entrada (anular compra). `null` si el stock ya no alcanza.
 * Al quedar en cero, el costo promedio vuelve a cero: la próxima compra lo fija.
 */
export function costoTrasSalida(
  stockActual: string,
  costoActual: string,
  cantidadSalida: string,
  costoSalida: string,
): SaldoCosto | null {
  const stock = aEscala(stockActual, ESCALA_STOCK);
  const costo = aEscala(costoActual, ESCALA_COSTO);
  const cantidad = aEscala(cantidadSalida, ESCALA_STOCK);
  const costoUnidad = aEscala(costoSalida, ESCALA_COSTO);
  if (cantidad <= 0n) throw new Error('La cantidad de salida debe ser positiva');
  const nuevoStock = stock - cantidad;
  if (nuevoStock < 0n) return null;
  if (nuevoStock === 0n) return { stock: desdeEscala(0n, ESCALA_STOCK), costo: desdeEscala(0n, ESCALA_COSTO) };
  let nuevoCosto = dividirRedondeado(stock * costo - cantidad * costoUnidad, nuevoStock);
  if (nuevoCosto < 0n) nuevoCosto = 0n;
  return { stock: desdeEscala(nuevoStock, ESCALA_STOCK), costo: desdeEscala(nuevoCosto, ESCALA_COSTO) };
}

/** Costo de una unidad base. El factor es cuántas unidades trae la presentación (cajetilla x20). */
export function costoUnitarioBase(costoPresentacion: string, factor: string): string {
  const costo = aEscala(costoPresentacion, ESCALA_COSTO);
  const fac = aEscala(factor, ESCALA_STOCK);
  if (fac <= 0n) throw new Error('El factor debe ser positivo');
  return desdeEscala(dividirRedondeado(costo * 1000n, fac), ESCALA_COSTO);
}

export interface AristaReceta {
  padre: string;
  hijo: string;
}

/** true si la receta nueva, junto con las demás de la sucursal, se contiene a sí misma. */
export function recetaTieneCiclo(origen: string, componentes: readonly string[], aristas: readonly AristaReceta[]): boolean {
  const grafo = new Map<string, string[]>();
  for (const arista of aristas) {
    if (arista.padre === origen) continue;
    const lista = grafo.get(arista.padre);
    if (lista) lista.push(arista.hijo);
    else grafo.set(arista.padre, [arista.hijo]);
  }
  grafo.set(origen, [...componentes]);

  const pila = new Set<string>();
  const visita = (id: string): boolean => {
    if (pila.has(id)) return true;
    pila.add(id);
    for (const hijo of grafo.get(id) ?? []) {
      if (visita(hijo)) return true;
    }
    pila.delete(id);
    return false;
  };
  return visita(origen);
}
