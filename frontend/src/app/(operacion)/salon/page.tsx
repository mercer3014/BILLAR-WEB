import { LayoutOperacion } from '@/components/layout/layout-operacion';
import { PantallaSalon } from '@/views/pantalla-salon';

export default function PaginaSalon() {
  return (
    <LayoutOperacion titulo="Salón">
      <PantallaSalon />
    </LayoutOperacion>
  );
}