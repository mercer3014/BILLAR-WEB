import type {
  AbrirTurno,
  ArquearTurno,
  CerrarTurno,
  CrearMovimientoCaja,
  DenominacionCaja,
  MotivoCaja,
  MovimientoCajaDetalle,
  ReporteCaja,
  ResultadoArqueo,
  ResultadoCierre,
  ResumenTurnoCaja,
  TurnoActualRespuesta,
} from '@taco/shared';
import { api } from '@/services/api';

export function obtenerTurnoActual(): Promise<TurnoActualRespuesta> {
  return api<TurnoActualRespuesta>('/caja/turno-actual');
}

export function obtenerDenominaciones(): Promise<DenominacionCaja[]> {
  return api<DenominacionCaja[]>('/caja/denominaciones');
}

export function obtenerMotivosCaja(): Promise<MotivoCaja[]> {
  return api<MotivoCaja[]>('/caja/motivos');
}

export function abrirTurno(datos: AbrirTurno): Promise<ResumenTurnoCaja> {
  return api<ResumenTurnoCaja>('/caja/turnos', { method: 'POST', body: datos });
}

export function registrarMovimiento(datos: CrearMovimientoCaja): Promise<MovimientoCajaDetalle> {
  return api<MovimientoCajaDetalle>('/caja/movimientos', { method: 'POST', body: datos });
}

export function obtenerReporteX(): Promise<ReporteCaja> {
  return api<ReporteCaja>('/caja/reporte-x');
}

export function arquearTurno(turnoId: string, datos: ArquearTurno): Promise<ResultadoArqueo> {
  return api<ResultadoArqueo>(`/caja/turnos/${turnoId}/arqueo`, { method: 'POST', body: datos });
}

export function cerrarTurno(turnoId: string, datos: CerrarTurno): Promise<ResultadoCierre> {
  return api<ResultadoCierre>(`/caja/turnos/${turnoId}/cerrar`, { method: 'POST', body: datos });
}
