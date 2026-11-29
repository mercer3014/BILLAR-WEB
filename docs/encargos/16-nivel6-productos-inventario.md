# Encargo 16 — Nivel 6: Productos e inventario

**Agente:** Claude CLI (sonnet) · **Escribir en:** `backend/src/`, `backend/test/`, `backend/prisma/demo.ts`, `shared/src/`, `shared/test/`, `frontend/src/`. Reglas comunes del encargo 15. Modelos: `Producto`, `CategoriaProducto`, `UnidadMedida`, `ComponenteProducto`, `Presentacion`, `MovimientoInventario`, `ConteoInventario(+Detalle)`, `Proveedor`, `ProveedorProducto`, `Compra`, `CompraItem`. Reutiliza `productos.*` del nivel 3.

## Backend (permisos `productos.editar`, `inventario.ajustar`, `compras.registrar`, `proveedores.editar`)

- CRUD de categorías y productos (código único por sucursal, precio, costo, controla stock, stock mínimo, imagen opcional, borrado lógico). Optimistic locking con `version`.
- Combos/preparados con `ComponenteProducto`: al vender un combo se descuentan los componentes (corrige el pendiente del nivel 3).
- Kardex: `GET /productos/:id/kardex` con saldo resultante.
- Ajuste de inventario con motivo (merma, rotura, consumo interno) y conteo físico (`ConteoInventario`) que genera los ajustes por diferencia.
- Proveedores (CRUD) y compras: registrar compra con items → entrada de stock y costo promedio ponderado; anular compra revierte.
- Alertas: `GET /productos/alertas` con stock ≤ mínimo.

## Frontend

Reemplaza el placeholder de `/productos` por `views/pantalla-productos.tsx` con pestañas: **Catálogo** (grilla/lista con búsqueda, filtro por categoría, crear/editar en diálogo), **Inventario** (stock, alertas resaltadas, ajuste, conteo físico), **Compras** (nueva compra con proveedor e items, historial), **Proveedores**. Quita `productos` de `constants/modulos-pendientes.ts`. Campos: código con `CampoCodigo`, precio con `CampoMonto`, cantidades con `CampoEntero`, nombre con `CampoTexto`.

## Pruebas y verificación

Código duplicado → 409; ajuste sin permiso → 403; compra suma stock y recalcula costo promedio; combo descuenta componentes. Las cuatro órdenes de siempre y `curl`. No hagas commits ni instales nada. Resumen en español.
