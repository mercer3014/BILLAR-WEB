export type ProductoEjemplo = {
  id: string;
  nombre: string;
  precio: number;
  stock: number | null;
  imagen: string;
  /** Sin stock numérico (bebidas preparadas en barra). */
  preparado?: boolean;
  stockBajo?: boolean;
};

export const productosEjemplo: ProductoEjemplo[] = [
  {
    id: 'pacena-620',
    nombre: 'Paceña 620 ml',
    precio: 18,
    stock: 46,
    imagen: '/demo/productos/pacena-620.webp',
  },
  {
    id: 'huari-620',
    nombre: 'Huari 620 ml',
    precio: 20,
    stock: 8,
    stockBajo: true,
    imagen: '/demo/productos/huari-620.webp',
  },
  {
    id: 'coca-cola-2l',
    nombre: 'Coca-Cola 2 L',
    precio: 18,
    stock: 21,
    imagen: '/demo/productos/coca-cola-2l.webp',
  },
  {
    id: 'chuflay',
    nombre: 'Chuflay',
    precio: 25,
    stock: null,
    preparado: true,
    imagen: '/demo/productos/chuflay.webp',
  },
  {
    id: 'cigarrillos',
    nombre: 'Cigarrillos',
    precio: 15,
    stock: 30,
    imagen: '/demo/productos/cigarrillos.webp',
  },
  {
    id: 'papas-fritas',
    nombre: 'Papas fritas',
    precio: 9,
    stock: 14,
    imagen: '/demo/productos/papas-fritas.webp',
  },
  {
    id: 'agua-1500',
    nombre: 'Agua 1,5 L',
    precio: 8,
    stock: 25,
    imagen: '/demo/productos/agua-1500.webp',
  },
  {
    id: 'corona-355',
    nombre: 'Corona 355 ml',
    precio: 22,
    stock: 18,
    imagen: '/demo/productos/corona-355.webp',
  },
  {
    id: 'mani-salado',
    nombre: 'Maní salado',
    precio: 8,
    stock: 20,
    imagen: '/demo/productos/mani-salado.webp',
  },
  {
    id: 'singani-1l',
    nombre: 'Singani 1 L',
    precio: 120,
    stock: 6,
    stockBajo: true,
    imagen: '/demo/productos/singani-1l.webp',
  },
  {
    id: 'coca-cola-lata',
    nombre: 'Coca-Cola lata',
    precio: 8,
    stock: 40,
    imagen: '/demo/productos/coca-cola-lata.webp',
  },
  {
    id: 'fernet-coca',
    nombre: 'Fernet con Coca',
    precio: 30,
    stock: null,
    preparado: true,
    imagen: '/demo/productos/fernet-coca.webp',
  },
];