import { redirect } from 'next/navigation';

/** El panel se retiró del menú (decisión del dueño, 06/12): sus cifras ya están en Reportes. */
export default function PaginaPanel() {
  redirect('/reportes');
}
