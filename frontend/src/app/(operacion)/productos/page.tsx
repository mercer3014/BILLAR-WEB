import { redirect } from 'next/navigation';

const DESTINO_POR_PESTANA: Record<string, string> = {
  catalogo: '/catalogo',
  inventario: '/inventario',
  compras: '/compras',
  proveedores: '/proveedores',
};

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Redirección desde la ruta anterior `/productos` (y `?pestana=…`) a su nueva sección. */
export default async function PaginaProductos({ searchParams }: Props) {
  const params = await searchParams;
  const raw = params.pestana;
  const pestana = (Array.isArray(raw) ? raw[0] : raw)?.toLowerCase() ?? '';
  redirect(DESTINO_POR_PESTANA[pestana] ?? '/catalogo');
}
