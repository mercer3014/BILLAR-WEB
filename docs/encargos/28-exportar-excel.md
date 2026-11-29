# Encargo 28 — Exportar a Excel (.xlsx) con imágenes

**Agente:** Cursor (composer-2.5) · **Escribir en:** `backend/src/`, `backend/test/`, `shared/src/`, `shared/test/`, `frontend/src/services/`, y en el frontend solo los botones de exportar en `views/pantalla-productos.tsx`, `views/pantalla-clientes.tsx`, `components/ajustes/seccion-bitacora.tsx`, `components/productos/` (proveedores, compras, inventario). Lee `AGENTS.md`.

`exceljs` y `sharp` ya están instalados en el backend (no instales nada más).

## Qué exportar (obligatorio)

Un archivo `.xlsx` por pantalla, generado en el servidor con `exceljs`:

1. **Productos** (`GET /exportar/productos.xlsx`, permiso `productos.editar` o `inventario.ajustar`): **todos** los datos: foto (la imagen incrustada en la celda, miniatura de ~64 px generada con `sharp` desde el archivo guardado o la imagen de demo de `frontend/public/demo/`), código, código de barras, nombre, descripción, categoría, unidad, tipo (simple/combo/preparado), componentes del combo, precio de venta, costo promedio, margen (Bs y %), controla stock, stock actual, stock mínimo, estado de stock (bajo/ok), stock valorizado, estado, presentaciones de compra, creado y actualizado. Filtros opcionales iguales a la pantalla (categoría, búsqueda, solo bajos de stock).
2. **Clientes** (`GET /exportar/clientes.xlsx`, `clientes.editar`): todos los datos (tipo, nombre, teléfono, correo, documento con complemento, razón social, límite de crédito, saldo fiado, disponible, visitas/cuentas, último consumo, notas, estado).
3. **Bitácora** (`GET /exportar/bitacora.xlsx`, `bitacora.ver`): con los mismos filtros de la pantalla (usuario, acción, entidad, rango de fechas); fecha y hora en America/La_Paz, usuario, sucursal, acción, entidad, detalle legible. **Respeta el arqueo ciego**: oculta montos de caja a quien no tenga `caja.ver_esperado`, igual que la ruta actual. Máximo 50 000 filas (si hay más, 400 pidiendo acotar fechas).
4. Además: **Proveedores**, **Compras** (con ítems) e **Inventario/kardex** de un producto, con el mismo formato.

## Formato de cada libro

- Hoja con título (negocio, sucursal, fecha de generación en La Paz, filtros aplicados) y la tabla con encabezados en negrita, fila de encabezado inmovilizada, autofiltro, anchos de columna acordes, montos con formato `#,##0.00` en Bs, fechas como fecha real de Excel, textos que empiecen con `= + - @` neutralizados (reutiliza la idea de `escaparCelda` de `shared/src/rules/reportes.rule.ts`).
- Nombre de archivo: `productos-centro-2026-11-29.xlsx` (sin acentos ni espacios). `Content-Type` de xlsx y `Content-Disposition: attachment`.
- Generación en streaming o por lotes para no cargar todo en memoria; límite de solicitudes como el resto.

## Frontend

Botón **Exportar a Excel** (ícono de descarga, compacto) en cada pantalla; descarga el archivo con los filtros que el usuario tiene puestos; muestra "Generando…" y errores en diálogo centrado.

## Pruebas

Backend: cajero sin permiso → 403; el libro de productos tiene la imagen incrustada (`workbook.getImages().length > 0`) y todas las columnas; bitácora oculta montos sin `caja.ver_esperado`; fórmulas neutralizadas. Verifica con las órdenes de siempre (shared build/test, backend typecheck/test, frontend typecheck/lint). No hagas commits ni instales dependencias. Resumen en español.
