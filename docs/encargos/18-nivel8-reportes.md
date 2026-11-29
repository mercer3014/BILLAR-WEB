# Encargo 18 — Nivel 8: Reportes

**Agente:** Claude CLI (sonnet) · **Escribir en:** `backend/src/`, `backend/test/`, `shared/src/`, `shared/test/`, `frontend/src/`. Reglas comunes del encargo 15. Todo de solo lectura con `@Requiere('reportes.ver')`, filtrado por sucursal (el dueño puede elegir "todas sus sucursales").

## Backend

Consultas agregadas eficientes (usa los índices existentes; si una consulta necesita SQL, `$queryRaw` parametrizado, nunca concatenado):

- Ventas por jornada y por rango de fechas: total, por método de pago (confirmado vs pendiente), tiempo vs consumo, descuentos, anulaciones.
- Uso de mesas: horas jugadas y facturación por mesa y por tipo, ocupación por hora del día (mapa de calor 24×7).
- Productos: más vendidos, margen (precio − costo), stock valorizado.
- Turnos: cierres con diferencias de arqueo, sangrías.
- Exportar CSV (UTF-8 con BOM, separador `;` para Excel en español).

## Frontend

Reemplaza `/reportes` por `views/pantalla-reportes.tsx`: selector de rango (hoy, ayer, 7 días, mes, personalizado) y sucursal; tarjetas de indicadores, gráficos SVG propios sin librerías nuevas (barras y mapa de calor), tablas con orden, botón Exportar CSV e Imprimir. Montos en Bs con formato boliviano. Quita `reportes` de `modulos-pendientes.ts`. Sin cifras inventadas: con datos vacíos, estado vacío explicado.

## Pruebas y verificación

Totales del reporte coinciden con la suma de pagos de la jornada; cajero sin `reportes.ver` → 403; CSV abre con acentos correctos. Cuatro órdenes de siempre y `curl`. No hagas commits ni instales nada. Resumen en español.
