import type { ClaseMovimientoCaja } from '@taco/shared';
import type { NombreIcono } from '@/components/ui/icono';

/**
 * Nombres que entiende quien no es contador. Internamente siguen siendo
 * sangría (SANGRIA), ingreso (INGRESO) y egreso (EGRESO).
 */
export const ACCION_MOVIMIENTO: Record<
  ClaseMovimientoCaja,
  { titulo: string; ayuda: string; icono: NombreIcono; corto: string; plural: string }
> = {
  SANGRIA: {
    titulo: 'Retirar efectivo a la caja fuerte',
    ayuda: 'Sacas billetes de la gaveta para guardarlos. No es un gasto: el dinero sigue siendo del negocio.',
    icono: 'candado',
    corto: 'A caja fuerte',
    plural: 'A caja fuerte',
  },
  EGRESO: {
    titulo: 'Registrar un gasto o pago',
    ayuda: 'Dinero que sale de la gaveta: hielo, limpieza, adelanto de sueldo, pago a un proveedor.',
    icono: 'menos',
    corto: 'Gasto o pago',
    plural: 'Gastos y pagos',
  },
  INGRESO: {
    titulo: 'Agregar efectivo a la caja',
    ayuda: 'Dinero que entra y no es una venta, por ejemplo el cambio que trae el dueño.',
    icono: 'mas',
    corto: 'Efectivo agregado',
    plural: 'Efectivo agregado',
  },
};

export const ACCION_RESUMEN = {
  titulo: 'Ver resumen del turno',
  ayuda: 'Cuánto se vendió hasta ahora y cuánto debería haber en la gaveta, sin cerrar la caja.',
  icono: 'reportes' as NombreIcono,
};
