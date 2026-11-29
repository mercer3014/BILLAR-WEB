import type { ProductoCatalogo } from '@taco/shared';
import type { NombreIcono } from '@/components/ui/icono';

export type FiltroCatalogo =
  | 'mas_vendidos'
  | 'cervezas'
  | 'gaseosas'
  | 'tragos'
  | 'cigarrillos'
  | 'snacks'
  | 'combos';

export const CATEGORIAS_CATALOGO: { id: FiltroCatalogo; etiqueta: string; icono: NombreIcono }[] = [
  { id: 'mas_vendidos', etiqueta: 'Más vendidos', icono: 'productos' },
  { id: 'cervezas', etiqueta: 'Cervezas', icono: 'productos' },
  { id: 'gaseosas', etiqueta: 'Gaseosas', icono: 'consumo' },
  { id: 'tragos', etiqueta: 'Tragos', icono: 'consumo' },
  { id: 'cigarrillos', etiqueta: 'Cigarrillos', icono: 'productos' },
  { id: 'snacks', etiqueta: 'Snacks', icono: 'consumo' },
];

const PALABRAS: Record<Exclude<FiltroCatalogo, 'mas_vendidos' | 'combos'>, string[]> = {
  cervezas: ['cerveza', 'pacena', 'huari', 'corona'],
  gaseosas: ['gaseosa', 'coca', 'agua', 'sprite', 'fanta'],
  tragos: ['trago', 'chuflay', 'singani', 'fernet', 'ron', 'vodka'],
  cigarrillos: ['cigarr', 'tabaco'],
  snacks: ['snack', 'papa', 'mani', 'chips'],
};

const normalizar = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

function coincideFiltro(producto: ProductoCatalogo, filtro: FiltroCatalogo): boolean {
  if (filtro === 'combos') {
    return normalizar(`${producto.nombre} ${producto.categoria.nombre}`).includes('combo');
  }
  if (filtro === 'mas_vendidos') return true;
  const texto = normalizar(`${producto.nombre} ${producto.categoria.nombre}`);
  const claves = PALABRAS[filtro];
  return claves.some((c) => texto.includes(c)) || normalizar(producto.categoria.nombre).includes(filtro);
}

/** Productos visibles con buscador y categoría de mosaico. */
export function filtrarCatalogo(
  productos: ProductoCatalogo[],
  buscar: string,
  filtro: FiltroCatalogo,
): ProductoCatalogo[] {
  const q = normalizar(buscar.trim());
  return productos.filter((p) => {
    if (!coincideFiltro(p, filtro)) return false;
    if (!q) return true;
    return normalizar(`${p.nombre} ${p.codigo} ${p.categoria.nombre}`).includes(q);
  });
}