# Encargo 29 — Todos los formularios y diálogos caben en la ventana sin scroll

**Agente:** Antigravity (gemini-4-neon-high) · **Escribir solo en:** `frontend/src/components/**/dialogo-*.tsx`, `frontend/src/components/ajustes/`, `frontend/src/components/clientes/`, `frontend/src/components/caja/`, `frontend/src/components/productos/` (solo los diálogos), `frontend/src/components/layout/dialogo-*.tsx`, `frontend/src/views/pantalla-cambiar-clave.tsx`, `frontend/src/components/ui/campo.tsx` y `frontend/src/components/ui/dialogo.tsx`. **No toques** `views/pantalla-productos.tsx`, `views/pantalla-clientes.tsx` ni `seccion-bitacora.tsx` (otro agente agrega ahí botones de exportar). Lee `AGENTS.md`.

## Problema

El usuario ve los formularios "demasiado grandes": el de **Nueva sucursal** y el de **Nuevo producto**, entre otros, obligan a desplazarse arriba y abajo. Ningún formulario debe necesitar scroll vertical en una ventana de **1366×768** ni en **1440×900** (escritorio y laptop), y en tablet horizontal 1024×768 lo mínimo posible.

## Qué hacer

1. Recorre **todos** los diálogos y formularios (`grep -r "<Dialogo" frontend/src`): producto, categoría, compra, proveedor, ajuste, conteo, cliente, cobro de fiado, reserva, abrir mesa, cobro, descuento, motivo, traspaso, apertura y cierre de caja, sangría/ingreso/egreso, sucursal, nueva sucursal, zona, mesa, tarifa, usuario, rol, PIN, dispositivo, ticket, registrar equipo, cambiar clave.
2. Compáctalos:
   - grillas de 2–4 columnas en escritorio con anchos acordes al dato (código, teléfono, montos, cantidades cortos; nombre, dirección, razón social anchos);
   - etiquetas más pequeñas y pegadas al campo;
   - menos espacio vertical entre campos (gap 10–12 px), encabezado y pie del diálogo más bajos (padding 16–20 px);
   - en `components/ui/campo.tsx` permite una variante compacta (`compacto`) de 40 px de alto para formularios densos, manteniendo 44 px como predeterminado en pantallas táctiles (`@media (pointer: coarse)`);
   - textos de ayuda en una línea o como `title`/`aria-describedby`;
   - secciones opcionales (presentaciones, galería, notas) plegadas o en pestañas dentro del diálogo;
   - el diálogo usa el ancho necesario (hasta ~900 px) en vez de crecer hacia abajo;
   - `max-h-[calc(100dvh-2rem)]` con el pie de botones siempre visible (pie fijo dentro del diálogo, el cuerpo es el único que puede desplazarse en pantallas muy bajas).
3. En teléfono (360–430 px) una columna y scroll natural del cuerpo con el pie visible.
4. Mantén los componentes de `components/ui/campos/` y su validación; no cambies la lógica de envío.

## Verificación

Ejecuta tú mismo `pnpm --filter @taco/frontend typecheck` y `pnpm --filter @taco/frontend lint` hasta que pasen. No hagas commits ni instales dependencias. Al final, tabla diálogo → antes/después (columnas, alto aproximado) en español.
