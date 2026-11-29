# Encargo 31 — Interfaz más limpia (pedido del dueño)

El dueño quiere una interfaz limpia, con solo los datos necesarios. Solo frontend; no toques backend ni shared salvo que se indique. Respeta los tokens de color (`var(--txt)`, `var(--bg)`, `var(--sec)`, etc.), que todo funcione en **modo claro y oscuro**, objetivos táctiles de 44 px y `aria-label` en español.

## 1. Barra superior (`components/layout/barra-superior.tsx`, `components/theme/interruptor-tema.tsx`)

- **Quita la métrica "Turno"** (la de escritorio y la del panel desplegable en móvil). Si el usuario **no tiene turno abierto**, muestra en su lugar un aviso pequeño "Sin caja abierta" que lleve a `/caja` (si sí hay turno, no se muestra nada). Si el panel desplegable de métricas extra queda vacío, quita también su botón.
- **Tema en un solo botón circular**: un único botón redondo (`rounded-full`, 40–44 px) que alterna claro/oscuro. En modo claro muestra la luna ("Cambiar a tema oscuro"); en oscuro, el sol ("Cambiar a tema claro"). Transición suave del ícono (rotación/fundido corto, respetando `prefers-reduced-motion`).
- **Usuario como círculo con iniciales**: en vez de la caja "AG Administrador Ge… ⌄", un círculo (40–44 px) con las iniciales; en modo claro fondo negro y letras blancas (`bg-[var(--txt)] text-[var(--bg)]`), en oscuro se invierte solo. Al pulsarlo abre el mismo menú de ahora, que muestra arriba el nombre completo y el rol. `aria-label="Cuenta de <nombre>"`.

## 2. Tarjeta de mesa (`components/salon/tarjeta-mesa.tsx`)

Hoy repite información: el chip OCUPADA/LIBRE, la franja de color y la etiqueta EN VIVO dicen lo mismo; y el pie "en 4 min → Bs 410,00" confunde porque el monto grande (Bs 459) incluye consumo y el del pie es solo tiempo.

- Etiqueta sobre la foto: **"EN USO"** en vez de "EN VIVO" (y "EN PAUSA" si está pausada).
- **Chip de estado solo para lo excepcional**: EXCEDIDA (+N MIN), PAUSADA, RESERVADA, INACTIVA, MANT. Quita los chips OCUPADA y LIBRE (la franja de color superior y la etiqueta de la foto ya lo dicen). Mantén la leyenda de colores del salón.
- Quita la línea de descripción ("Pool 9 pies"): ya la dicen la pestaña de filtro y el nombre. Pásala al `title`/`aria-label` de la tarjeta.
- **Mesa en uso**: una sola fila, tiempo a la izquierda y total (tiempo + consumo − descuento) a la derecha; debajo la barra de avance del bloque. El pie, en texto pequeño y secundario, dice solo el **aumento**: `+Bs 5,00 en 4 min` (es `montoSiguiente − monto del tiempo actual`). Pausada: `En pausa · 42 min`. Fijo vencido: igual que hoy. Si no hay próximo cambio y hay cliente, el cliente.
- **Mesa libre**: una sola fila con "Libre" a la izquierda (secundario) y `Bs 20,00/h` a la derecha. Sin "— : —" ni "Toca para abrir" (toda la tarjeta sigue siendo el botón para abrir, con su `aria-label`).
- Todas las tarjetas de la grilla con la misma altura sin importar el estado.

## 3. Salón: buscador (`views/pantalla-salon.tsx` o donde esté)

Hazlo más ancho (unos 320–360 px en escritorio; ancho completo en móvil).

## 4. Detalle de mesa (`views/pantalla-detalle-mesa.tsx`, `components/salon/catalogo-mesa.tsx`, `panel-cuenta-mesa.tsx`)

- **Solo la grilla de productos se desplaza**: el buscador y las categorías quedan fijos arriba y la grilla tiene su propio scroll; la página entera no se desplaza en escritorio (la pantalla ocupa el alto disponible bajo la barra superior; la cuenta y el panel de la mesa también desplazan su contenido internamente si no caben). En móvil/pestañas puede seguir como hoy.
- **Quitar ítem con ícono de basurero** en vez de "×" (agrega el ícono `basurero` a `components/ui/icono.tsx` con el mismo estilo de trazo del resto). `aria-label="Quitar <producto>"`.
- **Motivo sin teclear**: el diálogo de quitar ítem (hoy `dialogo-motivo.tsx` pide escribir) muestra opciones rápidas como botones de selección única: **"Me equivoqué"** (seleccionada por defecto), "El cliente cambió de pedido", "Producto agotado o en mal estado" y "Otro…" (solo esta abre el campo de texto). Así quitar algo es: basurero → Confirmar. El motivo se sigue enviando al servidor (la bitácora lo necesita; el esquema exige mínimo 3 caracteres). Si `DialogoMotivo` se usa para otras cosas (anular cuenta), dale opciones propias que tengan sentido ("Mesa abierta por error", "El cliente se fue sin consumir", "Otro…") o deja el texto libre ahí; no rompas esos usos.

## 5. Indicador de Next.js

Quita el botón flotante "N" de desarrollo de Next: `devIndicators: false` en `frontend/next.config.ts`.

## Verificación

`pnpm --filter @taco/frontend typecheck` y `lint` (ajusta al nombre real). No hagas commits, no instales nada, no toques backend ni la base. Resumen final en español con la lista de archivos cambiados.
