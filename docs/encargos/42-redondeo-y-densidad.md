# Encargo 42 — Esquinas redondeadas y espacios más justos

El dueño quiere dejar las esquinas rectas: una interfaz **redondeada, limpia y compacta**, que aproveche el espacio (poco padding y poco margen, sin apretar ni cortar texto). Se cambia todo el sistema: ingreso, lobby de sucursales y todo lo que hay dentro de la sucursal.

Lee `AGENTS.md`. Español en textos. Tailwind 4 con variables de tema. **Solo cambias clases de estilo**: no toques lógica, textos, permisos, llamadas a la API ni nombres de props.

## Escala de redondeo (ya está en `styles/tokens.css`; úsala siempre, nada de valores sueltos)
| Clase | Radio | Para qué |
| --- | --- | --- |
| `rounded-xs` | 6 px | chips de estado, insignias pequeñas, contadores, etiquetas |
| `rounded-sm` | 10 px | botones, campos (`input`, `select`, `textarea`), botones de ícono, pestañas y filtros |
| `rounded-md` | 14 px | tarjetas, filas de lista sueltas, paneles internos, tablas (contenedor con `overflow-hidden`) |
| `rounded-lg` | 20 px | diálogos, hojas laterales, paneles grandes de página, tarjeta del ingreso |
| `rounded-full` | píldora | avatares, bolas de mesa, puntos de estado, filtros tipo píldora, contadores redondos |

Reglas:
- Reemplaza `rounded-[var(--radio-chico)]` por `rounded-sm` y `rounded-[var(--radio-dialogo)]` por `rounded-lg` (o por la clase que corresponda al elemento según la tabla).
- Todo elemento con `border` y fondo propio (caja, tarjeta, campo, botón, aviso) lleva redondeo. Sin redondeo solo quedan: líneas divisorias (`border-t`/`border-b` dentro de una tarjeta), filas internas de una tabla o lista ya contenida en una tarjeta redondeada, y la barra lateral/superior pegadas al borde de la pantalla.
- Grupos segmentados (botones pegados uno a otro, p. ej. «Todas | Billar | Consumo»): el contenedor lleva `rounded-sm overflow-hidden` y los botones internos sin radio; o bien botones separados con `gap-1` y cada uno `rounded-sm`.
- Imágenes dentro de una tarjeta redondeada: el contenedor con `overflow-hidden` para que la foto respete las esquinas.
- Nunca un borde de color en un solo lado (`border-l-4`, `border-t-[3px]` de color): no los vuelvas a poner.
- Sombras: casi ninguna. Si un elemento flota (menú, diálogo), usa `shadow-[var(--sombra-dialogo)]`.

## Densidad (espacios)
- Página: `p-3 sm:p-4` (no `p-6`/`p-8`); separación entre bloques `gap-3`.
- Tarjetas y paneles: `p-3` (máximo `p-4` en paneles grandes de escritorio); entre elementos internos `gap-2`.
- Filas de lista/tabla: `px-3 py-2`.
- Formularios: separación entre campos `gap-2.5`/`gap-3`; etiquetas pegadas al campo (`gap-1`).
- Diálogos: cuerpo `p-4`, pie `px-4 py-3`.
- Mantén los objetivos táctiles de 44 px (`min-h-[44px]`) en botones de pantalla táctil: se reduce el aire alrededor, no el área tocable.
- No achiques letras ni pongas `truncate` donde antes cabía el texto: compactar no es cortar.

## Entrega
- `pnpm --filter @taco/frontend exec tsc --noEmit` y `pnpm --filter @taco/frontend lint` sin errores.
- No hagas commits. Al terminar, escribe en `qa/redondeo/<tu-nombre>.md` la lista de archivos que tocaste y cualquier duda.
