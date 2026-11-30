# Encargo 40 — Auditoría y corrección responsive

El dueño quiere que TACO se vea y se use bien en **teléfono (360–430 px)**, **tablet (768–1024 px)** y **laptop (1280–1366 px)**, además del escritorio grande. Revisa el código de tus pantallas (te toca una mitad, ver abajo) y **corrige** lo que encuentres. No cambies lógica de negocio ni la API.

Lee `AGENTS.md`. Español en textos y nombres. Tailwind 4, variables de tema (`var(--txt)`, `var(--sup)`, etc.). Reutiliza lo que ya existe: `components/ui/fila-desplazable.tsx` (filas de chips/pestañas con scroll horizontal en una línea), `components/layout/hoja-lateral.tsx`, `Campo`/`CampoTexto` (prop `buscador` para barras de filtros compactas), `BotonIcono`.

## Qué buscar y corregir
1. **Desbordes horizontales**: nada debe provocar scroll horizontal de la página a 360 px (anchos fijos `w-[...]`, `min-w-[...]` grandes, grillas con columnas fijas, textos largos sin `truncate`/`min-w-0`, números que no caben).
2. **Tablas**: en teléfono deben ir dentro de un contenedor con `overflow-x-auto` o pasar a filas/tarjetas apiladas; nunca cortar columnas importantes (monto, acciones).
3. **Barras de herramientas y filtros**: que envuelvan bien (`flex-wrap`) o usen `FilaDesplazable`; botones de acción no deben quedar fuera de pantalla. Filtros compactos (sin etiquetas grandes encima; ver Bitácora y Catálogo como modelo).
4. **Diálogos** (`components/ui/dialogo.tsx` y los de cada módulo): a 360 px no deben salirse; grillas de 2–3 columnas pasan a 1 columna; pie con botones que envuelven.
5. **Objetivos táctiles**: botones e íconos tocables de al menos 40–44 px en táctil.
6. **Alturas**: pantallas con paneles de scroll propio (Salón, detalle de mesa, Ventas) usan `lg:h-[calc(100dvh-64px)]`; en teléfono el contenido fluye y la barra inferior (56 px) no tapa botones (deja `pb-[56px]` o equivalente donde haga falta).
7. **Imágenes**: proporción fija (`aspect-*`, `object-cover`), sin deformarse.
8. **Texto**: títulos que no rompan el diseño en pantallas chicas (tamaños con `sm:`/`lg:`).

## Reparto
- **Agente A (Cursor)**: `pantalla-salon`, `pantalla-detalle-mesa`, `pantalla-ventas`, `pantalla-barra`, `pantalla-caja`, `pantalla-clientes`, `pantalla-panel` y sus componentes (`components/salon`, `components/caja`, `components/clientes`, `components/barra`, `components/panel`).
- **Agente B (Grok)**: `pantalla-catalogo`, `pantalla-inventario`, `pantalla-compras`, `pantalla-proveedores`, `pantalla-productos`, `pantalla-reportes`, `pantalla-usuarios`, `pantalla-bitacora`, `pantalla-ajustes`, `pantalla-cambiar-clave` y sus componentes (`components/productos`, `components/reportes`, `components/ajustes`), más `components/layout` (barra lateral, superior, inferior).
No toques archivos del otro agente. Si un componente compartido de `components/ui` necesita cambio, descríbelo en tu informe en vez de editarlo.

## Entrega
- `pnpm --filter @taco/frontend exec tsc --noEmit` y `pnpm --filter @taco/frontend lint` sin errores.
- Commits pequeños en tu rama con mensajes en español (sin co-autores).
- Informe final: lista de problemas encontrados (archivo, ancho donde fallaba, qué hiciste). No digas que algo está verificado si no lo verificaste.
