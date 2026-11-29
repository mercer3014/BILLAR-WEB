import { Controller, Get, Header, Query } from '@nestjs/common';
import { exportarReportesSchema, filtroReportesSchema, type ExportarReportes, type FiltroReportes } from '@taco/shared';
import { Contexto } from '../decorators/contexto.decorator.js';
import { Requiere } from '../decorators/requiere.decorator.js';
import { ValidacionZod } from '../pipes/validacion-zod.pipe.js';
import { ReportesService } from '../services/reportes.service.js';
import type { ContextoSolicitud } from '../types/contexto-solicitud.js';

/** CAPA CONTROLLER: reportes operativos de solo lectura. */
@Controller('reportes')
export class ReportesController {
  constructor(private readonly reportes: ReportesService) {}

  @Requiere('reportes.ver')
  @Get('resumen')
  resumen(@Contexto() ctx: ContextoSolicitud, @Query(new ValidacionZod(filtroReportesSchema)) q: FiltroReportes) {
    return this.reportes.resumen(ctx, q);
  }

  @Requiere('reportes.ver')
  @Get('exportar')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="reportes.csv"')
  exportar(@Contexto() ctx: ContextoSolicitud, @Query(new ValidacionZod(exportarReportesSchema)) q: ExportarReportes) {
    return this.reportes.exportarCsv(ctx, q);
  }
}