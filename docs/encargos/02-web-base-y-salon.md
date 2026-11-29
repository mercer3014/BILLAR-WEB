# Encargo 02 — Frontend base: tokens, temas, estructura adaptable y salón

> Nota (2026-11-28): encargo histórico. Las rutas `apps/api`, `apps/web` y `packages/shared` pasaron a `backend/`, `frontend/` y `shared/` con carpetas por capa (ver README).

**Agente:** Cursor (composer-2.5) · **Carpeta permitida:** solo `apps/web/` (no tocar `package.json` ni instalar nada; las dependencias ya están).

Lee primero `AGENTS.md` (raíz) y mira el prototipo: `docs/prototipo/prototipo-sin-imagenes.html` (CSS completo en el `<style>`) y las capturas `docs/prototipo/s1.png`, `s3.png`, `s5.png`, `s10.png`.

## Objetivo

Dejar la app Next.js 16 (App Router, `src/`) lista con la identidad visual del prototipo, en modo oscuro **y claro**, que se vea igual en Chrome, Edge, Firefox y Safari y en pantallas de 360 px a 3840 px.

## Qué crear

1. **Configuración:** `next.config.ts` (`reactStrictMode`, `poweredByHeader: false`), `tsconfig.json` (estricto, alias `@/*` → `src/*`), `postcss.config.mjs` con `@tailwindcss/postcss`, `eslint.config.mjs` con `eslint-config-next`, `.browserslistrc` (últimas 2 versiones de Chrome, Edge, Firefox y Safari; Safari iOS ≥ 16).
2. **Tokens** en `src/styles/tokens.css` como variables CSS + `@theme` de Tailwind 4:
   - Oscuro (por defecto), tomado del prototipo: `--bg #000`, `--sup #1C1C1E`, `--ele #2C2C2E`, `--lin #3A3A3C`, `--linf #48484A`, `--txt #F5F5F7`, `--sec #8E8E93`, acento `--neon #FF6B00`, estados `--libre #00E35A`, `--ocupada #FF1A12`, `--excedida #FF6B00`, `--pausada #0A84FF`, `--reservada #A040FF`.
   - **Claro** (`[data-tema="claro"]`): fondo gris papel neutro `#F2F2F0`, superficie `#FFFFFF`, elevado `#E9E9E6`, líneas `#D4D4D0`/`#BDBDB8`, texto `#111111`, secundario `#5C5C60`; el naranja se oscurece a `#C24E00` para contraste AA; los estados se oscurecen lo justo para AA sobre blanco. Nada de cremas ni pasteles.
   - Espacios, radios (2 y 4 px), sombra dura del prototipo (`6px 6px 0 rgba(0,0,0,.6)`, en claro `rgba(0,0,0,.18)`) solo para diálogos.
3. **Fuentes** con `next/font/google`: Bricolage Grotesque (títulos), Atkinson Hyperlegible Next (texto) y Chivo Mono (cifras), con `display: swap` y solo el subconjunto latino. Si Atkinson Hyperlegible Next no estuviera en `next/font/google`, usar Atkinson Hyperlegible.
4. **Tema:** `src/components/tema/` con un script en línea en `<head>` que aplique el tema guardado (`localStorage`) o el del sistema **antes de pintar** (sin destello), y un interruptor luna/sol accesible.
5. **Componentes base** en `src/components/ui/`: `Boton` (variantes primario, secundario, fantasma, acento; mínimo 44 px de alto), `Campo` (con `label` real y mensaje de error), `Dialogo` (Radix `Dialog`, **centrado**, con título, texto corto y acciones; también `confirmar()` y `avisar()` que devuelven una promesa), `Insignia` (la bola numerada del prototipo), `Chip` de estado, `Icono` (SVG propios del prototipo: copia los `<svg>` de trazo cuadrado que hay en el HTML; nada de librerías de íconos genéricas).
6. **Estructura** `src/components/estructura/`: barra lateral de 88 px en ≥ 1024 px (como el prototipo), **barra inferior** en teléfonos, barra superior con título, selector de sucursal, métricas (Por cobrar, En caja, Mesas, Turno) que en pantallas chicas se pliegan, interruptor de tema y hora. Navegación: Salón, Caja, Productos, Clientes, Reportes, Ajustes.
7. **Pantalla `/salon`** (`src/app/(operacion)/salon/page.tsx`) con datos de ejemplo en `src/features/salon/datos-ejemplo.ts`: filtros por tipo y zona, leyenda de estados y grilla de `TarjetaMesa` como en `s3.png`. La grilla es fluida con `repeat(auto-fill, minmax(220px, 1fr))` y en TV (≥ 1920 px) agranda letra y tarjetas. El cronómetro y el monto se calculan en vivo con `calcularCobroTiempo` de `@taco/shared` (actualizar cada segundo con un único `setInterval` para toda la grilla). Debe mostrar «en N min pasa a Bs X» con `proximoCambio`. Las fotos van en un `div` con `background-image` (aún no hay imágenes reales: usa un color de respaldo).
8. **Pantalla `/ingreso`** solo visual (sin backend todavía), como `s1.png`: elegir usuario, PIN con teclado numérico en pantalla y también con el teclado físico; en teléfonos la foto se oculta y queda solo el panel.

## Reglas de interfaz

- Usar elementos reales (`button`, `input`, `label`, `nav`, `main`), foco visible y `aria-*` donde corresponda.
- Respetar `prefers-reduced-motion`. Movimiento solo para cambios de estado de mesa.
- Nada de lo prohibido en `AGENTS.md` (degradados, emojis, glass, Inter, etc.). Sin toasts: todo aviso va por `Dialogo`.
- Unidades `rem` y `clamp()` para la escala tipográfica; probar 360, 768, 1024, 1440 y 1920 px.
- Sin funciones CSS que Safari 16 no soporte sin alternativa.

## Terminado cuando

`pnpm --filter @taco/web typecheck`, `pnpm --filter @taco/web lint` y `pnpm --filter @taco/web build` pasan sin errores. Responde con la lista de archivos creados y cualquier duda.
