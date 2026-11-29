import { LayoutOperacion } from '@/components/estructura/layout-operacion';
import { PantallaSalon } from '@/features/salon/pantalla-salon';

export default function PaginaSalon() {
  return (
    <LayoutOperacion titulo="Salón">
      <PantallaSalon />
    </LayoutOperacion>
  );
}