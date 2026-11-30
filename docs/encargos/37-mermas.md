# Encargo 37 — Mermas fuera de cuenta

Lo que sale del stock sin venderse (botella rota, cortesía a un cliente, consumo del personal, producto vencido) hoy solo se puede registrar como "ajuste" escondido en Inventario. El dueño necesita que **registrarlo sea rápido desde la barra/caja** y **verlo por turno y en reportes**, porque es plata que se pierde.

Lee `AGENTS.md`. Ya existe `POST /inventario/ajustes` (`ajusteInventarioSchema`, `CLASES_AJUSTE = MERMA, ROTURA, CONSUMO_INTERNO, ENTRADA, SALIDA`) y `TipoMovimientoInventario` tiene `MERMA` y `CONSUMO_INTERNO`. Reutilízalo. **Puedes crear una migración** pequeña (`backend/prisma/migrations/<fecha>_mermas/`) si hace falta; nada destructivo.

## Datos y API

- Clases de merma visibles para el usuario: **Rotura**, **Cortesía**, **Consumo del personal**, **Vencido**, **Otra**. Guarda la clase de forma consultable (p. ej. columna `clase_ajuste` en `movimiento_inventario`, y `turno_id` del turno abierto de quien la registra), no solo dentro del texto del motivo.
- `POST /mermas` (o amplía el ajuste) con `{ productoId, cantidad, clase, nota? }`: descuenta stock con costo promedio actual, movimiento `MERMA` (o `CONSUMO_INTERNO` para personal/cortesía), bitácora, evento de caja/inventario. Si el producto es combo/preparado, descuenta sus componentes como al vender. Nota obligatoria solo para "Otra".
- Nuevo permiso `inventario.merma` (Cajero, Encargado y Dueño por defecto); que los roles existentes lo reciban.
- `GET /mermas?desde&hasta&turnoId&clase`: lista con producto, cantidad, clase, costo valorizado (cantidad × costo), quién y cuándo; totales por clase.

## Frontend

- **Diálogo "Registrar merma"** compacto (como los del encargo 29, sin scroll a 1366×768): buscar producto con foto (los más vendidos primero), cantidad con − / +, clase como botones de selección única con ícono, nota opcional. Muestra "Se descontará del stock · costo Bs X". Un solo toque para confirmar.
- Accesos: botón **Merma** en Caja (junto a Sangría / Ingreso / Egreso, en `components/caja/resumen-turno.tsx`) y en **Inventario** (`views/pantalla-inventario.tsx`), y en el menú de acciones de cada producto de la lista de inventario.
- **En Caja**: tarjeta "Mermas del turno": total valorizado y por clase, con la lista desplegable. También en el reporte X/Z del turno (`components/caja/dialogo-reporte.tsx` / `ticket-caja.tsx`) una línea "Mermas (costo)".
- **En Reportes**: bloque "Mermas" del rango: total, por clase y top 5 productos, y exportar a Excel (reutiliza `LibroExportacion` del backend si agregas `GET /exportar/mermas.xlsx`).
- Responsivo a 375 px, claro y oscuro.

No toques `components/salon/*`, `views/pantalla-ventas.tsx`, `components/layout/*` ni `constants/enlaces-nav.ts` (otros agentes trabajan ahí).

## Pruebas

Backend: merma descuenta stock y crea movimiento con clase y turno; combo descuenta componentes; sin permiso 403; "Otra" sin nota → 400; totales por clase.

## Verificación

shared build+test, backend typecheck+test, frontend typecheck+lint — **pega la salida final real**. No hagas commits, no instales nada, no uses curl ni toques la base de desarrollo. Resumen en español con archivos cambiados. Nada de SIAT, meseros ni propinas.
