import type { MesaSalon } from '@taco/shared';
import { tipoFiltroDesdeMesa } from '@/utils/salon-vista';

export type AccionMesa = 'abrir' | 'agregar' | 'cobrar' | 'pausar' | 'reanudar' | 'traspasar';

/** Qué permite la sesión en el salón. El servidor lo vuelve a comprobar. */
export type PermisosMesa = {
  abrir: boolean;
  agregar: boolean;
  cobrar: boolean;
};

export type AlAccionarMesa = (accion: AccionMesa, mesa: MesaSalon) => void;

/** Cuenta abierta en la mesa, tenga o no partida por tiempo. */
export function cuentaDeMesa(mesa: MesaSalon): string | null {
  return mesa.partida?.cuentaId ?? mesa.cuentaAbierta?.cuentaId ?? null;
}

/** Libre (o reservada: llegó quien reservó) y con permiso para ocuparla. */
export function puedeAbrirse(mesa: MesaSalon, permisos: PermisosMesa): boolean {
  if (mesa.estado !== 'LIBRE' && mesa.estado !== 'RESERVADA') return false;
  if (cuentaDeMesa(mesa)) return false;
  return mesa.tipo.cobraTiempo ? permisos.abrir : permisos.agregar;
}

export function mostrarControlPausa(mesa: MesaSalon): boolean {
  return tipoFiltroDesdeMesa(mesa) !== 'pool' || mesa.estado === 'PAUSADA';
}
