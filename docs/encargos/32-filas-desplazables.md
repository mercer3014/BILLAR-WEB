# Encargo 32 — Pestañas y filtros en una sola fila desplazable

Al dueño le gustó cómo quedaron en móvil los filtros del Salón (Todas · Pool · Cartas · Salas · Consumo): **una sola fila que se desliza de izquierda a derecha** en vez de partirse en varias líneas desalineadas. Hay que llevar esa técnica a las demás pantallas.

Referencia: `frontend/src/views/pantalla-salon.tsx`, el bloque `aria-label="Filtros por tipo"` (contenedor con `overflow-x-auto overscroll-x-contain` y fila interior `flex w-max min-w-full flex-nowrap`).

## 1. Componente reutilizable

Crea `frontend/src/components/ui/fila-desplazable.tsx`:

- Contenedor con `overflow-x-auto overscroll-x-contain`, desplazamiento táctil suave, `scroll-snap` suave por elemento y **sin barra de scroll visible** (añade una utilidad en `globals.css`, p. ej. `.sin-barra-scroll`, para Chrome/Firefox/Safari).
- Fila interior `flex flex-nowrap w-max min-w-full`; los hijos no se encogen ni parten su texto (`shrink-0 whitespace-nowrap`).
- **Sombra/degradado en el borde** derecho (y en el izquierdo cuando ya se desplazó) que indica que hay más elementos; desaparece cuando no hay nada más que ver. Usa los tokens de color para que funcione en claro y oscuro.
- Al cambiar el elemento activo, que lo desplace a la vista (`scrollIntoView({ inline: 'nearest', block: 'nearest' })`), respetando `prefers-reduced-motion`.
- Props: `children`, `etiqueta` (aria-label de la región), `className`. No debe romper `role="tablist"` ni la navegación con flechas que ya usan `hooks/use-pestanas-teclado.ts`: el componente solo envuelve; el `role` y los botones los pone cada pantalla.
- En pantallas anchas, donde todo cabe, se ve igual que hoy (una fila, sin sombras).

## 2. Dónde aplicarlo

- **Productos** (`views/pantalla-productos.tsx`): las pestañas Catálogo · Inventario · Compras · Proveedores, y cualquier fila de filtros/categorías de esa pantalla que hoy se parta en varias líneas.
- **Clientes** (`views/pantalla-clientes.tsx`): sus pestañas/filtros.
- **Reportes** (`views/pantalla-reportes.tsx`): el selector de rango (hoy, semana, mes…) y los chips de filtros que usan `flex-wrap`.
- **Caja** (`views/pantalla-caja.tsx`) y **Ajustes** (`views/pantalla-ajustes.tsx` y el menú de secciones de `components/ajustes/`): pestañas o menús horizontales que en móvil se partan.
- Revisa las demás pantallas de `views/` y `components/` buscando filas de botones/pestañas con `flex-wrap` que en 375 px queden en 2–3 líneas desalineadas, y aplícalo también. **No toques** `pantalla-salon.tsx`, `pantalla-detalle-mesa.tsx`, `components/salon/*`, `components/layout/barra-superior.tsx`, `components/theme/*`, `components/ui/icono.tsx` ni `next.config.ts` (otro agente está trabajando ahí ahora).
- No lo uses para formularios ni para grillas de tarjetas o productos: solo para filas de pestañas, filtros y chips.

## Verificación

Comprueba a 375 px, 768 px y 1366 px de ancho que cada fila queda en una sola línea, se desliza con el dedo o con la rueda + Shift, y que en escritorio no cambió nada visible. `pnpm --filter @taco/frontend typecheck` y `lint`. No hagas commits ni instales nada; no toques backend ni la base. Resumen final en español con la lista de archivos cambiados.
