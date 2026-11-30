# Encargo 33 — Botones que se sienten botones, íconos y tiempo en vivo

Pedido del dueño: que la interfaz responda al pasar el cursor, menos texto donde un ícono basta, agregar productos más rápido y ver el tiempo correr de verdad. Solo frontend (y `shared` si hace falta una función pura). Claro y oscuro, táctil de 44 px, `aria-label` en español, `prefers-reduced-motion` respetado.

## 1. Estados hover / foco / pulsado en todo el sistema

Causa raíz: Tailwind 4 deja `cursor: default` en los `<button>`, así que el puntero no cambia y nada parece clicable.

- En `globals.css` (capa base): `button:not(:disabled), [role='button'], [role='tab'], a, label[for], summary { cursor: pointer; }` y `:disabled { cursor: not-allowed; }`.
- Estados con los tokens existentes, rápidos (120–160 ms, `transition-colors`/`transform`), sin moverse de sitio:
  - **Botones neutros** (bordeados o sin fondo: +, −, categorías Cervezas/Gaseosas…, pestañas, Pre-cuenta, Descuento, Combos, filtros): al pasar, fondo `var(--ele)` o borde `var(--txt)`; al pulsar `active:scale-[0.97]`.
  - **Botones primarios** (negros): al pasar, un poco más claros/oscuros según tema (p. ej. `hover:opacity-90` o un token si existe).
  - **Acciones destructivas** (basurero, Eliminar, Anular, Desactivar): ícono/texto gris por defecto y **rojo al pasar** (usa el token de rojo/peligro que ya tenga el tema; si no hay, agrega `--peligro` en claro y oscuro con contraste AA) con fondo rojo muy suave.
  - **Tarjetas de producto del catálogo** (detalle de mesa y Productos): al pasar, borde `var(--txt)` y la foto con un leve zoom (`scale-[1.03]` dentro de `overflow-hidden`).
  - **Tarjetas de mesa del Salón**: borde más marcado al pasar.
  - Foco con teclado (`focus-visible`) siempre visible y distinto del hover.
- Hazlo en el componente base (`components/ui/boton.tsx` y similares) cuando se pueda, y en los botones sueltos que no lo usan. Recorre todas las pantallas: salón, detalle de mesa, cobro, caja, productos (catálogo, inventario, compras, proveedores), clientes, reportes, ajustes y diálogos.

## 2. Íconos en lugar de texto

- **Exportar a Excel**: ícono de hoja de cálculo verde tipo Excel (dibujado como el resto de íconos de `components/ui/icono.tsx`, nombre `excel`; no uses el logo de Microsoft) + texto corto "Exportar". En móvil, solo el ícono con `aria-label="Exportar a Excel"`.
- **Editar y eliminar en tablas** (Clientes, Productos, Proveedores, Usuarios, Mesas, Tarifas, Sucursales… donde haya "Editar"/"Eliminar"/"Desactivar" en texto): botones de solo ícono (`lapiz`, `basurero`, y el que corresponda), 40–44 px, con `aria-label` ("Editar Juan Pérez") y un **tooltip** al pasar/enfocar (componente pequeño propio o `title` + `aria-label`; que no tape la fila). Eliminar en rojo al pasar (punto 1).

## 3. Agregar producto con un toque en la tarjeta

En el catálogo del detalle de mesa (`components/salon/catalogo-mesa.tsx`): **un clic o toque en cualquier parte de la tarjeta agrega 1 unidad** (el botón + sigue existiendo). Recomendación del orquestador en vez de doble clic: el doble clic en tablet hace zoom, no se descubre solo y es más lento; con un toque, dos toques = 2 unidades.

- Respuesta visual inmediata: la insignia de cantidad de la esquina sube con un pequeño "pop" y la tarjeta destella el borde.
- Evita duplicados accidentales por doble disparo táctil (ignora un segundo toque en < 250 ms solo si viene del mismo evento de puntero) pero permite toques rápidos intencionales.
- Mientras se envía, no bloquees la tarjeta: encola o agrupa (el backend ya tiene `POST /cuentas/:id/items`; si llegan 3 toques seguidos puedes mandar 3 solicitudes o una con cantidad 3, lo que sea más simple y robusto).
- Accesible: la tarjeta es un `button` con `aria-label="Agregar <producto>, Bs X"`.

## 4. Tiempo en vivo que se ve correr

Hoy el reloj del Salón y del detalle muestra `22:40:00`: los segundos siempre en `:00` porque se calcula con minutos enteros, y parece congelado.

- El cronómetro debe mostrar **segundos reales** (tiempo jugado sin pausas, a partir de `iniciaEn`, pausas y el desfase del servidor que ya existe en `useAhoraServidor`), avanzando cada segundo. El cobro sigue calculándose por minutos con la regla actual (no cambies `shared/src/rules/tarifa.rule.ts`).
- Cuando el **monto cambia** (sube un bloque), el número hace una transición breve (destello o conteo corto) para que se note el cambio.
- La barra de avance del bloque avanza suave.
- Rendimiento: un solo intervalo por pantalla (no uno por tarjeta) o `requestAnimationFrame` limitado a 1 Hz; las mesas libres no se re-renderizan.

## 5. Tiempo contratado vencido: extra corriendo y desglose

Para partidas con tiempo **fijo/prepago** (`minutosContratados`):

- **Tarjeta del Salón**: antes de vencer, cuenta regresiva ("Quedan 12:34"); al vencer, chip "+N MIN" (ya existe) y el reloj pasa a mostrar el **extra corriendo** en color de acento: `Extra 00:12:45`.
- **Detalle de mesa** (`panel-estado-mesa.tsx` y el desglose de la cuenta): bloque **"Detalle del tiempo"** con:
  - Tiempo contratado (p. ej. 1 h) → Bs X
  - Extra (12 min) → Bs Y
  - **Total tiempo → Bs X + Y**
  Calcula X evaluando la regla con el tiempo contratado y Y = total − X (función pura en `shared` si hace falta, con prueba). Para tiempo libre, el desglose muestra los tramos de `detalle` (franja, minutos, precio/h, monto) si hay más de uno.
- El mismo desglose aparece en el diálogo de cobro y en la pre-cuenta.

## 6. Productos: vista de tarjetas y vista de lista (`views/pantalla-productos.tsx`)

Ya existe un interruptor Grilla/Lista con texto y una tabla pobre (sin fotos). Mejóralo:

- **Interruptor con íconos** (`grilla` y `lista`, 2 botones de solo ícono con tooltip y `aria-pressed`), junto al buscador. La elección se **recuerda** (`localStorage`, clave por usuario o general).
- **Vista lista tipo escritorio**: miniatura 40×40 (la misma imagen de la tarjeta, recortada, con el ícono de respaldo si no hay foto), Código, Nombre (y código de barras debajo, en pequeño), Categoría, Tipo, Precio, Costo, Margen %, Stock (en rojo si está bajo el mínimo, "—" si no controla stock) y Estado. Encabezados **ordenables** (clic alterna asc/desc, `aria-sort`). Filas compactas (48 px), encabezado fijo al desplazar, hover de fila. En móvil se convierte en lista de filas con foto + nombre + precio + stock (sin tabla ancha).
- **Abrir edición con un clic** en la tarjeta o en la fila (no doble clic: igual que en el catálogo de la mesa, funciona en tablet). Quita el enlace de texto "Editar" de la tarjeta.
- **Acciones visibles sin abrir nada**: en la tarjeta, al pasar el cursor (y siempre visibles en táctil) dos botones de ícono en la esquina: lápiz (Editar) y basurero (Eliminar, rojo al pasar). En la lista, la columna final con los mismos dos íconos.
- **Eliminar** reutiliza `eliminarProducto` (borrado lógico que ya existe; el backend impide borrar si es componente de un combo). Confirmación en diálogo centrado: "¿Eliminar Paceña 620 ml? Ya no aparecerá para vender; su historial de ventas se conserva." con **Eliminar** (rojo) y **Cancelar**. El error del backend se muestra en el mismo diálogo.
- El diálogo de edición sigue teniendo su propio botón Eliminar.

## 7. Salón: abrir la mesa con un clic (ya funciona, que se note)

En las tarjetas de mesa ocupadas, un clic ya abre el detalle (consumo, agregar y quitar productos), y en las libres abre la mesa. No agregues doble clic (el primer clic ya navega). Solo asegúrate de que se note: cursor de mano, hover del punto 1 y un `title` "Ver consumo de Pool 1".

## Verificación

Typecheck y lint del frontend (y `shared` build/test si tocas shared). Prueba en 1366×768 y 375 px, claro y oscuro. No hagas commits, no instales dependencias, no toques backend ni la base. Resumen final en español con archivos cambiados.
