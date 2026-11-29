# Auditoría QA — Accesibilidad, Responsive, Navegadores y Rendimiento del Frontend

- **Proyecto:** TACO (Billar El Junte) — `@taco/frontend` (Next.js 16.4.6, React 19.3.1, Tailwind CSS 4.3.5)
- **Alcance y metodología:** Auditoría estática de código sobre los 56 archivos de `frontend/src/`, reglas compartidas en `shared/src/`, configuración (`frontend/.browserslistrc`, `frontend/next.config.ts`) y artefactos compilados en `frontend/.next/` (manifiestos, 15 chunks JS y 1 chunk CSS). *No se ejecutaron comandos ni navegadores; las capturas visuales quedan a cargo del orquestador.*
- **Fecha:** 2026-11-28

---

## Resumen ejecutivo

| Severidad | Cantidad | Temas críticos principales |
| --- | ---: | --- |
| **Crítica** | 5 | Re-renderizado total del salón cada 1 s + `calcularCobroTiempo` (con `new Intl.DateTimeFormat`) × 60 mesas/s; bug en `CampoMonto` que multiplica importes por ×100/×10; menú de usuario recortado fuera de pantalla a 360–390 px; tarjetas compactas aplastadas/recortadas a 768–1024 px; build `.next` desactualizado sirviendo botones de 34 px |
| **Alta** | 12 | Contraste AA fallido en `tokens.css` (oscuro y claro) y badge `EN VIVO` en modo claro; Enter y botón `OK` no envían en modo PIN; objetivos táctiles de ~20 px en `/ingreso`; Zod v4 completo (132 KB) empaquetado sin usarse en runtime; errores ARIA en menú de `BarraSuperior` y botones repetidos en `TarjetaMesa`; `useCampo` roto en `<input type="email">`; contraste de bordes < 3:1 (WCAG 1.4.11) |
| **Media** | 12 | Doble anillo de foco en `Campo` por `:focus-visible` sin `@layer`; `CampoPin` intercepta teclas globalmente y tiene `input.sr-only` en el orden de tabulación; `<main>` ausente en `/ingreso` y jerarquía de encabezados; `bg-[var(--ele)]` anulado en `TarjetaMesa` destacada; `sizes` subestimado en móvil y `priority` en imagen oculta; pesos de fuente sobrantes/faltantes; `hour12: false` → `24:00`; layout 4K TV demasiado denso (15 columnas) |
| **Baja** | 6 | Títulos `<title>` estáticos por ruta; `alt` redundante en fotos de mesas; `id` de campo sin `useId()`; `DialogoActivo` sin `e.preventDefault()` ni `max-h` con scroll; falta estilo `disabled` en `Boton`; código muerto (`use-reloj-grilla.ts`, `mocks/*`) |

---

## 1. Hallazgos por severidad

### Críticos

#### C-01 — Re-renderizado global del salón cada 1 s y recálculo masivo de tarifas (CPU/memoria con 60 mesas)
- **Ubicación:**
  - `frontend/src/hooks/use-ahora-servidor.ts:14-19`
  - `frontend/src/views/pantalla-salon.tsx:39, 199-203, 214-218`
  - `frontend/src/components/salon/tarjeta-mesa.tsx:34, 51-55`
  - `frontend/src/components/salon/tarjeta-compacta.tsx:33, 40-42`
  - `shared/src/rules/tarifa.rule.ts:110-129, 194-298`
- **Problema:** `useAhoraServidor` ejecuta `setAhora(new Date(...))` cada **1 000 ms** en la raíz de `PantallaSalon`. Cada segundo se re-renderiza toda la pantalla (filtros, leyenda, barra y las 60 tarjetas, incluyendo mesas `LIBRE`/`RESERVADA`/`CONSUMO` sin cronómetro), ya que ni `TarjetaMesa` ni `TarjetaCompacta` están memorizadas. Peor aún: cada tarjeta activa invoca `calcularCobroTiempo()`, que en cada ejecución:
  1. Instancia un nuevo `new Intl.DateTimeFormat('en-US', { timeZone })` (`tarifa.rule.ts:111`), uno de los objetos más costosos de ICU/JS.
  2. Evalúa hasta 240 minutos hacia adelante para `proximoCambio` (`tarifa.rule.ts:292-298`), provocando con 60 mesas de ~2 h unas **60 construcciones de `Intl.DateTimeFormat` y ~9 000 llamadas a `formatToParts()` por segundo**, más miles de objetos `Date`/`Map`/arrays efímeros que disparan GC continuo en tablets y TVs.
  3. Paradójicamente, `tarjeta-mesa.tsx:54` calcula `const segundos = r.minutosJugados * 60`, por lo que el reloj en pantalla **nunca cambia los segundos** (siempre muestra `:00`) y 59 de cada 60 re-renderizados por minuto no alteran nada visible.
- **Corrección sugerida:**
  1. Cachear `Intl.DateTimeFormat` en un `Map<string, Intl.DateTimeFormat>` a nivel de módulo en `shared/src/rules/tarifa.rule.ts`.
  2. Envolver `TarjetaMesa` y `TarjetaCompacta` en `React.memo`.
  3. Aislar el reloj en un subcomponente liviano `<CronometroMesa />` que solo re-renderice el texto del reloj (y calcule segundos reales a partir de `iniciaEn` y `pausas` si se desean segundos en vivo), o suscribir a un reloj compartido por minuto (`minutoActual = Math.floor(ahoraMs / 60_000)`) para memorizar `calcularCobroTiempo` únicamente cuando cambie el minuto jugado.

#### C-02 — `CampoMonto` multiplica los importes por ×100 o ×10 al escribir o borrar
- **Ubicación:**
  - `frontend/src/components/ui/campos/campo-monto.tsx:17-37`
  - `frontend/src/utils/monto-campo.ts:12-18`
  - `shared/src/schemas/campos.schema.ts:44-49`
- **Problema:**
  1. `filtrarCampo('monto', ...)` (`campos.schema.ts:46-48`) normaliza el separador decimal a **punto** (ej. `"12,50"` → `"12.50"`).
  2. Inmediatamente después, `parsearMontoCampo` (`monto-campo.ts:15`) ejecuta `limpio.replace(/\./g, '').replace(',', '.')`, **eliminando el punto decimal** y convirtiendo `"12.50"` en `1250` (×100).
  3. Además, `CampoMonto` formatea el valor con `mostrarMontoCampo(valor)` en cada tecla (`1` → `"1,00"`), por lo que al presionar `Backspace` sobre `"1,00"` queda `"1,0"` → `filtrarCampo` devuelve `"1.0"` → `parsearMontoCampo` devuelve `10` (×10). El campo es inutilizable para ingresar montos con decimales.
- **Corrección sugerida:** Mantener el texto en edición en estado local (`useState`) dentro de `CampoMonto`, formatear con `mostrarMontoCampo` únicamente en `onBlur` (y al recibir cambios externos de `valor`), y hacer que `parsearMontoCampo` no destruya el punto decimal que produce `filtrarCampo`:
  ```ts
  export function parsearMontoCampo(texto: string): number | null {
    const limpio = texto.trim();
    if (!limpio) return null;
    // Si hay coma, el punto es separador de miles; si solo hay punto, es decimal (salida de filtrarCampo)
    const normal = limpio.includes(',')
      ? limpio.replace(/\./g, '').replace(',', '.')
      : limpio;
    const n = Number(normal);
    return Number.isFinite(n) ? n : null;
  }
  ```

#### C-03 — Menú desplegable de usuario cortado fuera del borde izquierdo en teléfonos (360×640 y 390×844)
- **Ubicación:** `frontend/src/components/layout/barra-superior.tsx:95, 140-159`
- **Problema:** En `360 px` y `390 px`, la fila superior de `<header className="... flex-wrap">` no cabe en una sola línea (Título `Salón` + botón de sucursal ≈ 195–250 px + bloque derecho Usuario + `InterruptorTema` ≈ 180 px > 328–358 px disponibles). Al hacer wrap, el bloque de usuario salta a la segunda línea pegado al **borde izquierdo** (`x = 16 px`, botón de ~82 px de ancho, borde derecho en `x = 98 px`). El menú desplegable usa `absolute right-0 min-w-[14rem]` (224 px), por lo que se extiende hasta `x = 98 - 224 = -126 px`, quedando **126 px recortados fuera de la pantalla** por `overflow-x: clip` en `body` y `LayoutOperacion`.
- **Corrección sugerida:** Alinear el grupo derecho con `ml-auto` para que al envolver quede pegado al borde derecho, o anclar el menú con `left-0 sm:left-auto sm:right-0` (y preferiblemente usar `Popover` / `DropdownMenu` de `radix-ui` con detección automática de colisión contra el viewport).

#### C-04 — Tarjetas compactas de «Salas y mesas de consumo» aplastadas y con texto/chip recortados a 768×1024 y 1024×768
- **Ubicación:**
  - `frontend/src/views/pantalla-salon.tsx:213-219`
  - `frontend/src/components/salon/tarjeta-compacta.tsx:55-75`
- **Problema:** El contenedor de tarjetas compactas usa `flex flex-col gap-3 sm:flex-row sm:gap-4` **sin `flex-wrap` ni CSS Grid**. Con las 4 salas/mesas de consumo del salón:
  - A **768×1024** (`736 px` útiles): cada tarjeta queda en `172 px` de ancho; descontando franja + foto (`86 px`) y padding (`24 px`), quedan solo **62 px** para el título `<h2>` y el `<Chip>` (`OCUPADA`/`RESERVADA` mide ~72–84 px). El título desaparece a 0 px y el chip se recorta por `overflow-hidden`.
  - A **1024×768** (`888 px` útiles con `BarraLateral` de 88 px): cada tarjeta mide `210 px` (solo `100 px` para título + chip), aplastando el nombre a ~16 px. Con 5 o más mesas compactas también rompe en `1366×768`.
- **Corrección sugerida:** Reemplazar la fila flex por una grilla adaptable en `frontend/src/views/pantalla-salon.tsx:213`:
  ```tsx
  <div
    className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 sm:gap-4"
    role="list"
    aria-label="Salas y consumo"
  >
  ```

#### C-05 — El build desplegado en `frontend/.next/` está desactualizado y sirve botones de 34 px en `TarjetaMesa`
- **Ubicación:**
  - Compilado: `frontend/.next/static/chunks/2u5y-aty46wzy.js` y `frontend/.next/static/chunks/2dahev60fgeka.css`
  - Fuente actual: `frontend/src/components/salon/tarjeta-mesa.tsx:115, 122`
- **Problema:** En `src/`, los botones `Agregar` y `Cobrar` ya tienen `h-11 min-h-11` (44 px), pero los chunks compilados en `frontend/.next/` todavía contienen `h-[34px] min-h-[34px]` (**34 px**, incumpliendo la regla 8 de `AGENTS.md` y WCAG 2.5.8). Además `.min-h-11` ni siquiera existe en `2dahev60fgeka.css`.
- **Corrección sugerida:** Recompilar `frontend` (`pnpm --filter @taco/frontend build`) antes de validar capturas o desplegar.

---

### Altos

#### A-01 — Contraste insuficiente en `tokens.css` (WCAG 2.2 AA 1.4.3 — < 4.5:1)
- **Ubicación:** `frontend/src/styles/tokens.css:4-51`, `frontend/src/components/ui/chip.tsx:35-42`, `frontend/src/components/ui/dialogo.tsx:114-118`, `frontend/src/components/ui/boton.tsx:15-16`, `frontend/src/components/layout/barra-superior.tsx:112, 240-248`
- **Problema:** Varias combinaciones de colores reales de texto normal (< 18 pt / < 14 pt negrita) no alcanzan el mínimo de **4.5:1**:
  - **Modo oscuro:**
    - `--sec` (`#8e8e93`) sobre `--ele` (`#2c2c2e`): **4.27:1** ✘ (botón `Cancelar` en footer de diálogo, rol en `TarjetaUsuarioPin` activa, ícono borrar PIN).
    - `--ocupada` (`#ff1a12`) sobre `--sup` (`#1c1c1e`): **4.38:1** ✘ (Chip `OCUPADA` de 11 px y mensajes de error `text-sm` en `Campo`/`CampoPin` sobre `/ingreso`).
    - `--reservada` (`#a040ff`) sobre `--sup` (`#1c1c1e`): **3.79:1** ✘ (Chip `RESERVADA` de 11 px).
  - **Modo claro:**
    - `--libre` (`#008f3d`) sobre `--sup` (`#ffffff`): **4.20:1** ✘ (Chip `LIBRE` de 11 px).
    - `--neon` / `--excedida` (`#c24e00`) sobre `--bg` (`#f2f2f0`): **4.27:1** ✘ (métrica «Por cobrar» de 17 px regular en `BarraSuperior` y `Boton variante="acento"` con texto `var(--bg)`).
- **Corrección sugerida:** Ajustar tokens en `frontend/src/styles/tokens.css` (valores verificados ≥ 4.5:1):
  - Oscuro: `--sec: #98989f` (4.94:1 sobre `--ele`), `--ocupada: #ff3b30` (4.86:1 sobre `--sup`), `--reservada: #b56bff` (5.38:1 sobre `--sup`).
  - Claro: `--libre: #007a33` (5.43:1 sobre `--sup`), `--neon` / `--excedida: #a84200` (5.43:1 sobre `--bg` y 6.10:1 sobre `--sup`).

#### A-02 — Contraste crítico del badge `EN VIVO` y etiqueta acento sobre foto oscura en modo claro
- **Ubicación:**
  - `frontend/src/components/salon/tarjeta-mesa.tsx:103-109`
  - `frontend/src/views/pantalla-ingreso.tsx:128-142`
- **Problema:** `TarjetaMesa` pinta el badge `EN VIVO` (10 px negrita) sobre fondo oscuro fijo `bg-[rgba(0,0,0,0.7)]` usando `color: var(--c)`. Al cambiar a `[data-tema='claro']`, `--ocupada` (`#c41410`), `--excedida` (`#c24e00`) y `--pausada` (`#0066cc`) se oscurecen para contrastar sobre blanco, provocando contrastes sobre negro de apenas **3.45:1** (`#c41410`), **4.38:1** (`#c24e00`) y **3.77:1** (`#0066cc`) — y menores (**2.66:1–3.37:1**) cuando la foto debajo aporta luminancia. El mismo efecto ocurre en `pantalla-ingreso.tsx:135` (`Operación en vivo` con `--neon` sobre `rgba(0,0,0,0.58)`).
- **Corrección sugerida:** En elementos sobre fondo oscuro fijo (`bg-[rgba(0,0,0,0.7)]` o `0.58`), definir tokens fijos luminosos independientes del tema (ej. texto `#ffffff` con punto de estado brillante `--c-vivo`, o mantener el color de texto del badge en `#f5f5f7` y el punto de color en su tono luminoso `#ff453a` / `#ff7a1a` / `#409cff`).

#### A-03 — Contraste de bordes de campos y anillo de foco < 3:1 (WCAG 2.2 AA 1.4.11)
- **Ubicación:** `frontend/src/styles/tokens.css:7-11, 38-39`, `frontend/src/styles/globals.css:26-29`, `frontend/src/components/ui/campo.tsx:24`
- **Problema:**
  1. Los bordes de campos de entrada, botones secundarios y la caja Buscar usan `--linf`:
     - Oscuro: `#48484a` sobre `--bg` (`#000000`) = **2.30:1** ✘; sobre `--sup` (`#1c1c1e`) = **1.86:1** ✘.
     - Claro: `#bdbdb8` sobre `--sup` (`#ffffff`) = **1.89:1** ✘; sobre `--bg` (`#f2f2f0`) = **1.68:1** ✘.
     Todos incumplen WCAG 1.4.11 (≥ 3:1 para límites identificables de controles de formulario).
  2. El anillo de foco `--pano` (`#0066ff`) sobre `--ele` (`#2c2c2e`) en modo oscuro alcanza solo **2.88:1** ✘ (< 3:1), afectando al botón activo de `InterruptorTema`, `TarjetaUsuarioPin` activa y las teclas del teclado numérico PIN.
- **Corrección sugerida:** Elevar `--linf` a `#68686d` en oscuro (3.11:1 sobre `--sup`, 3.84:1 sobre `--bg`) y `#8c8c87` en claro (3.41:1 sobre `--sup`, 3.04:1 sobre `--bg`). En modo oscuro usar `--pano: #2b82ff` (4.06:1 sobre `--ele`, 4.97:1 sobre `--sup`, 6.14:1 sobre `--bg`).

#### A-04 — Enter y el botón `OK` del teclado numérico no envían el formulario en modo PIN de `/ingreso`
- **Ubicación:**
  - `frontend/src/views/pantalla-ingreso.tsx:161-180`
  - `frontend/src/components/ui/campos/campo-pin.tsx:54-75, 158-164`
- **Problema:**
  - En modo **correo** (`pantalla-ingreso.tsx:269-283`), `FormularioCorreo` ya usa `<form onSubmit>` y `<Boton type="submit">`, por lo que `Enter` sí envía el formulario.
  - En modo **PIN** (el modo por defecto en equipos registrados), **no hay `<form>`**: el bloque renderiza un Fragment (`<>...</>`) y un `<Boton>` con `type="button"` (valor por defecto en `boton.tsx:20`). Además, `CampoPin` solo escucha `0-9` y `Backspace` en `window` y en `manejarTecladoOculto`, ignorando `Enter`.
  - El botón **`OK`** del teclado táctil (`campo-pin.tsx:158-164`) ejecuta `onClick={() => setIndiceActivo(longitudObjetivo - 1)}` y **no dispara el envío del PIN**.
- **Corrección sugerida:** Envolver el bloque PIN en `<form onSubmit={(e) => { e.preventDefault(); if (!enviando) void entrarConPin(); }}>`, poner `type="submit"` al botón `Entrar`, añadir una prop `onConfirmar?: () => void` a `CampoPin` invocada desde la tecla `OK` y al presionar `Enter` en el teclado.

#### A-05 — Objetivos táctiles inferiores a 44 px en botones de cambio de modo de `/ingreso`
- **Ubicación:** `frontend/src/views/pantalla-ingreso.tsx:196-218`
- **Problema:** Los botones `"Ingresar con correo y contraseña"`, `"Ingresar con PIN"` y `"Reintentar PIN en este equipo"` no tienen altura mínima ni padding vertical (`className="font-semibold text-[var(--txt)] underline-offset-2 hover:underline"`), resultando en un área táctil de **~20 px de alto** (incumple `AGENTS.md` regla 8 y WCAG 2.5.8).
- **Corrección sugerida:** Añadir `inline-flex min-h-[44px] items-center px-1` a los tres botones.

#### A-06 — El runtime completo de Zod v4 (131.9 KB) se empaqueta en `/ingreso` y `/salon` sin usarse en el cliente
- **Ubicación:**
  - `shared/src/schemas/campos.schema.ts:1`
  - `shared/src/index.ts:1-8`
  - `frontend/src/hooks/use-campo.ts:4`
  - `frontend/src/components/ui/campos/campo-pin.tsx:4`
  - Chunk generado: `frontend/.next/static/chunks/3mnn5fe85jvp9.js` (**131 962 B**)
- **Problema:** Ningún archivo de `frontend/src/` invoca `.parse()` ni `.safeParse()` de Zod todavía, pero al importar únicamente `CAMPOS` y `filtrarCampo` desde `@taco/shared`, el mismo módulo `campos.schema.ts` importa `zod` y declara esquemas top-level, impidiendo tree-shaking y arrastrando todo Zod v4 al chunk compartido de `/ingreso` y `/salon`.
- **Corrección sugerida:** Separar las constantes puras `CAMPOS` y `filtrarCampo` en `shared/src/rules/campos.rule.ts` (sin importar `zod`) y reexportarlas desde `shared/src/index.ts` (o un subpath `@taco/shared/campos`), dejando los esquemas Zod en `campos.schema.ts`. Ahorro estimado inmediato: **~100 KB JS** en ambas rutas.

#### A-07 — Errores graves de ARIA y teclado en `BarraSuperior` (menú de usuario y selector de sucursal)
- **Ubicación:** `frontend/src/components/layout/barra-superior.tsx:98-107, 142-201`
- **Problema:**
  1. **Menú de usuario (`role="menu"`, líneas 156-200):** Cuando `registrandoNombre` es `true`, renderiza un `<CampoTexto>` (`<label>` + `<input>`) y dos `<button>` sin rol dentro de `role="menu"`, violando la especificación ARIA (un `menu` solo puede contener `menuitem`/`menuitemcheckbox`/`menuitemradio`/`group`/`separator`). Además carece de cierre con `Escape`, clic fuera y navegación con flechas.
  2. **Botón de usuario en móvil (líneas 142-154):** Al ocultar el nombre (`hidden sm:inline`), el nombre accesible en teléfonos queda reducido a las iniciales (`"AC"`), sin `aria-label` descriptivo.
  3. **Botón de sucursal (líneas 98-107):** Declara `aria-haspopup="listbox"` pero no tiene `aria-expanded`, `onClick` ni ningún `listbox` asociado.
- **Corrección sugerida:** Usar `Dialog` o `DropdownMenu` de `radix-ui` (ya instalado en `package.json`) para el menú de usuario y mover el formulario «Registrar este equipo» a un diálogo centrado (regla 7 de `AGENTS.md`). Añadir `aria-label={`Menú de usuario: ${usuario.usuario.nombre}`}` al disparador. Quitar `aria-haspopup="listbox"` del botón de sucursal hasta que exista el selector o marcarlo como informativo (`<div>`) si el usuario solo tiene una sucursal.

#### A-08 — Botones repetidos sin contexto y tarjetas no accionables por teclado en `TarjetaMesa`
- **Ubicación:** `frontend/src/components/salon/tarjeta-mesa.tsx:44, 82-128`
- **Problema:**
  1. Con 60 mesas ocupadas, los botones `Agregar` y `Cobrar` (`líneas 113-126`) no incluyen el nombre de la mesa en su nombre accesible: un usuario de lector de pantalla encuentra 60 botones idénticos «Agregar» y 60 «Cobrar» (WCAG 2.4.6 / 4.1.2).
  2. Las tarjetas libres muestran `"Toca para abrir"` / `"Toca para cobrar"` (`línea 44`), pero `<article>` no tiene botón, enlace ni foco por teclado (WCAG 2.1.1).
  3. Tampoco tienen `onClick` conectado todavía (al igual que el falso buscador `<div>Buscar /</div>` en `pantalla-salon.tsx:184-188`).
- **Corrección sugerida:** Añadir `aria-label={`Agregar consumo a ${mesa.nombre}`}` y `aria-label={`Cobrar ${mesa.nombre}`}` (con texto visible corto, manteniendo coincidencia de etiqueta WCAG 2.5.3). Convertir el falso buscador en un `<input type="search">` con `<label className="sr-only">` o `<button>` real.

#### A-09 — `useCampo` falla en `<input type="email">` (`CampoCorreo`) al pegar y editar
- **Ubicación:** `frontend/src/hooks/use-campo.ts:26, 39, 49-53`, `frontend/src/components/ui/campos/campo-correo.tsx:26-31`
- **Problema:** Según el estándar HTML (Chrome, Edge, Firefox y Safari), `<input type="email">` **no soporta `selectionStart`, `selectionEnd` ni `setSelectionRange()`**. Por ello:
  1. `e.target.selectionStart` devuelve `null`, desactivando la preservación de cursor al escribir en medio de un correo.
  2. En `manejarPegado` (`use-campo.ts:50-53`), `selectionStart ?? valor.length` y `selectionEnd ?? valor.length` hacen que **pegar siempre concatene al final del correo existente** en lugar de reemplazar el texto seleccionado.
  3. Además `CampoCorreo` omite `autoCapitalize="none"` y `spellCheck={false}`, provocando mayúscula inicial automática en iOS Safari.
- **Corrección sugerida:** En `manejarPegado`, si `e.currentTarget.selectionStart === null`, permitir el pegado nativo y dejar que `onChange` filtre el resultado (no llamar `e.preventDefault()`). Añadir `autoCapitalize="none"` y `spellCheck={false}` en `CampoCorreo`.

#### A-10 — `CampoPin` secuestra el teclado globalmente y deja un `<input className="sr-only">` invisible en el orden de tabulación
- **Ubicación:** `frontend/src/components/ui/campos/campo-pin.tsx:54-68, 82-133`
- **Problema:**
  1. El `useEffect` (`líneas 54-68`) registra un listener global `window.addEventListener('keydown', ...)` que intercepta `0-9` y `Backspace` **incluso si hay un diálogo modal abierto** (`avisar()`/`confirmar()`) o si el foco está en otro elemento.
  2. `<input className="sr-only">` (`líneas 82-101`) permanece enfocable con `Tab`, creando una parada invisible sin indicador de foco visible (WCAG 2.4.7), seguida de 4 `<button>` individuales de dígitos y 12 teclas (17 paradas de Tab antes de `Entrar`).
- **Corrección sugerida:** Comprobar en `onKey` que no haya un diálogo abierto (`!document.querySelector('[role="dialog"]')`) ni foco dentro de otro `input`/`textarea`/`select`. Poner `tabIndex={-1}` en los 4 botones visuales de dígito (o hacer que el propio `<input>` cubra el contenedor de 4 cajas con `opacity-0` y refleje el foco visible sobre la caja activa mediante `focus-within`).

#### A-11 — `BarraSuperior` y barra de filtros de `PantallaSalon` se aprietan a 1024×768 y el `<input>` de `Campo` carece de `min-w-0`
- **Ubicación:**
  - `frontend/src/views/pantalla-salon.tsx:126, 176, 184`
  - `frontend/src/components/ui/campo.tsx:31`
- **Problema:**
  1. En `pantalla-salon.tsx:126`, la barra de controles usa `lg:flex-row` **sin `lg:flex-wrap`**. A `1024×768` (`888 px` útiles), los filtros (`~445 px`) + `Zona:` (`~130 px`) + `Buscar` (`150 px`) + gaps (`36 px`) dejan solo `127 px` para las 5 leyendas, partiéndolas en 3–4 líneas y comprimiendo los controles si el nombre de zona es largo.
  2. En `campo.tsx:31`, `<input className="min-h-[44px] flex-1 ...">` no incluye `min-w-0 w-full`. El tamaño intrínseco por defecto de un `<input>` (~170–200 px) puede empujar a `adornoFinal` (botón «Mostrar» en `CampoClave`) o desbordar contenedores estrechos (como el menú de `14rem` en `BarraSuperior` o con zoom al 200 %).
- **Corrección sugerida:** Añadir `lg:flex-wrap` en `pantalla-salon.tsx:126` y `min-w-0 w-full` al `<input>` en `campo.tsx:31`.

#### A-12 — Desalineación entre `.browserslistrc` (`iOS >= 16`) y el baseline de Tailwind CSS v4 (Safari 16.4+)
- **Ubicación:** `frontend/.browserslistrc:5`, `frontend/.next/static/chunks/2dahev60fgeka.css:4`
- **Problema:** `frontend/.browserslistrc` declara soporte para `iOS >= 16` (incluye Safari 16.0–16.3), pero Tailwind CSS v4.3.5 utiliza Lightning CSS con destino mínimo fijo **Safari 16.4 / Chrome 111 / Firefox 128** y **no lee `.browserslistrc`**. En el CSS actual, `@property` cuenta con fallback en `@layer properties` y `.text-white/85` emite fallback `#ffffffd9` antes de `@supports (color: color-mix(...))`, pero cualquier futura utilidad de opacidad con variables CSS (ej. `bg-[var(--txt)]/50`) o `color-mix(in oklab)` sin fallback rompería en iOS 16.0–16.1.
- **Corrección sugerida:** Alinear `.browserslistrc` a `iOS >= 16.4` (si el cliente lo permite) o documentar y probar explícitamente que no se utilicen modificadores `/opacidad` sobre variables CSS sin fallback en Safari 16.0–16.3.

---

### Medios

#### M-01 — Doble anillo de foco en `Campo` por regla `:focus-visible` fuera de `@layer` en `globals.css`
- **Ubicación:** `frontend/src/styles/globals.css:26-29`, `frontend/src/components/ui/campo.tsx:23, 31`
- **Problema:** `:focus-visible { outline: 2px solid var(--pano); outline-offset: 2px; }` está declarada **fuera de `@layer`** en `globals.css`. En CSS Cascade Layers (Tailwind v4), cualquier estilo sin capa tiene mayor prioridad que `@layer utilities`, anulando `outline-none` en `campo.tsx:31`. Al enfocar un campo por teclado se dibujan **dos anillos simultáneos** (uno de 2 px en el `<input>` interno y otro de 1 px + borde en el contenedor `focus-within`).
- **Corrección sugerida:** Envolver los estilos base de `globals.css` (`*`, `html`, `body`, `:focus-visible`) dentro de `@layer base { ... }`, y elevar el borde/outline de `focus-within` en `campo.tsx:23` a `focus-within:outline-2 focus-within:outline-offset-2` para mantener un único indicador claro de ≥ 2 px.

#### M-02 — Ausencia de `<main>`, doble `<h1>` en `/ingreso` y falta de `<h2>` de sección en `/salon`
- **Ubicación:**
  - `frontend/src/views/pantalla-ingreso.tsx:114-149`
  - `frontend/src/views/pantalla-salon.tsx:208-212`
  - `frontend/src/components/layout/layout-operacion.tsx:13-19`
- **Problema:**
  1. `/ingreso` no tiene landmark `<main>` (usa `<div>` y `<section>`), incumpliendo buenas prácticas WCAG 1.3.1 / 2.4.1. Además declara dos `<h1>` en el DOM (`líneas 136 y 148`; aunque el primero está bajo `aria-hidden`, conviene cambiarlo a `<p>`).
  2. En `pantalla-salon.tsx:210`, el encabezado `"Salas y mesas de consumo"` es un `<span>` dentro de `<section>`, dejando a los `<h2>` de cada `TarjetaCompacta` sin encabezado de sección ni `aria-labelledby`.
  3. Ni `/ingreso` ni `LayoutOperacion` incluyen enlace «Saltar al contenido principal» (skip link) para usuarios de teclado que deben atravesar `BarraLateral` y `BarraSuperior`.
- **Corrección sugerida:** Cambiar `<section>` de `/ingreso` a `<main>`, el `<h1>` decorativo de `pantalla-ingreso.tsx:136` a `<p>`, el `<span>` de `pantalla-salon.tsx:210` a `<h2 className="etiqueta shrink-0 text-[var(--sec)]">` (con `<h3>` en `TarjetaCompacta`), y agregar un enlace `<a href="#contenido-principal" className="sr-only focus:not-sr-only ...">Saltar al contenido</a>` en `LayoutOperacion`.

#### M-03 — Clase `bg-[var(--ele)]` en `TarjetaMesa` destacada es anulada por `bg-[var(--sup)]`
- **Ubicación:** `frontend/src/components/salon/tarjeta-mesa.tsx:84-85`, `frontend/.next/static/chunks/2dahev60fgeka.css:4`
- **Problema:** Cuando `destacada` es `true`, se aplican simultáneamente `bg-[var(--sup)]` y `bg-[var(--ele)]`. En el CSS compilado (`2dahev60fgeka.css`), `.bg-[var(--ele)]` aparece **antes** que `.bg-[var(--sup)]`, por lo que `bg-[var(--sup)]` siempre gana y el fondo destacado nunca se aplica. El mismo patrón frágil ocurre en `campo-pin.tsx:161, 189` (`bg-[var(--ele)]` + `bg-[var(--txt)]`) y `boton.tsx:28, 30` (`min-h-[44px]` + `min-h-[56px]`).
- **Corrección sugerida:** Usar ternarios excluyentes: `destacada ? 'bg-[var(--ele)] outline ...' : 'bg-[var(--sup)]'`.

#### M-04 — Imágenes: `sizes` subestimado en móvil en `TarjetaMesa` y `priority` en imagen oculta de `/ingreso`
- **Ubicación:**
  - `frontend/src/components/salon/tarjeta-mesa.tsx:92-98`
  - `frontend/src/views/pantalla-ingreso.tsx:116-127`
- **Problema:**
  - Todas las imágenes del proyecto usan `next/image` con `sizes` ✔. Sin embargo:
    1. `TarjetaMesa` declara `sizes="(max-width: 640px) 50vw, ..."`, pero `globals.css:97-101` cambia `.salon-grilla` a **1 columna (`100vw`)** por debajo de `480 px`. En teléfonos (360–480 px), Next.js sirve imágenes optimizadas para la mitad del ancho real (borrosas en pantallas 1×/2×).
    2. `PantallaIngreso` marca `priority` en `/demo/fondos/ingreso.webp` con `sizes="(max-width: 1024px) 0px, 55vw"` dentro de un contenedor `hidden lg:flex`. En teléfonos y tablets (`< 1024 px`), `priority` inyecta `<link rel="preload" as="image">`, descargando la imagen oculta innecesariamente, y `0px` en `sizes` puede hacer que algunos navegadores elijan el ancho mínimo o ignoren la condición.
- **Corrección sugerida:** En `TarjetaMesa`, usar `sizes="(max-width: 480px) 100vw, (max-width: 768px) 50vw, (max-width: 1280px) 33vw, (max-width: 1920px) 20vw, 280px"`. En `PantallaIngreso`, quitar `priority` (o usar `sizes="(min-width: 1024px) 55vw, 1px"` y renderizar la imagen solo cuando corresponda en escritorio).

#### M-05 — Fuentes: 3 pesos de `Bricolage_Grotesque` sin usar y peso `600` faltante en `Atkinson_Hyperlegible_Next`
- **Ubicación:** `frontend/src/styles/fuentes.ts:7-26`, `frontend/.next/static/chunks/2dahev60fgeka.css:1-3`
- **Problema:**
  1. `Bricolage_Grotesque` declara `weight: ['200', '400', '600', '700', '800']` generando 15 bloques `@font-face`, pero en `globals.css` solo se usan **`700`** y **`800`**.
  2. `Atkinson_Hyperlegible_Next` solo carga `['400', '700']`, mientras que botones, enlaces y etiquetas usan `font-semibold` (`600`) en toda la aplicación, provocando que cada navegador resuelva `600` distinto (salto a `700` o negrita sintética). Además es la única de las tres fuentes que no genera `@font-face` de fallback con `size-adjust`.
- **Corrección sugerida:** Reducir `Bricolage_Grotesque` a `weight: ['700', '800']` y añadir `'600'` a `Atkinson_Hyperlegible_Next` (si la fuente lo provee; de lo contrario, estandarizar el UI a `font-bold` / `700`).

#### M-06 — `formatoHora` usa `hour12: false` → produce `"24:xx"` a medianoche en Chrome/Edge/Safari/Firefox
- **Ubicación:** `frontend/src/utils/fecha.ts:7-20`, `frontend/src/components/layout/barra-superior.tsx:204`
- **Problema:** En ICU/ECMA-402, `{ hour12: false }` mapea a `hourCycle: 'h24'`, formateando las 00:05 como `"24:05"` (en un billar nocturno abierto pasada la medianoche esto ocurre cada noche). Además, `<time dateTime={hora}>` recibe `""` en el render inicial (SSR) y `"24:05"` a medianoche, ambos valores inválidos para el atributo `dateTime`. En `tarifa.rule.ts:113` sí se usó correctamente `hourCycle: 'h23'`.
- **Corrección sugerida:** Reemplazar `hour12: false` por `hourCycle: 'h23'` en `frontend/src/utils/fecha.ts:8, 18` y pasar `dateTime={hora || undefined}` en `barra-superior.tsx:204`.

#### M-07 — `socket.io-client` síncrono, `next/image` duplicado y Radix Dialog global en el bundle inicial
- **Ubicación:**
  - `frontend/src/views/pantalla-salon.tsx:5` (`2u5y-aty46wzy.js`: 59 742 B)
  - `frontend/src/app/layout.tsx:6` (`0usdbqk0ajhvb.js`: 41 685 B)
  - `frontend/.next/static/chunks/1ulgfai1myr6u.js` (15 072 B) y `31n8w069bnr53.js` (27 833 B)
- **Problema:**
  1. `socket.io-client` (~45 KB) se importa estáticamente en el nivel superior de `PantallaSalon`, bloqueando la hidratación inicial del salón antes de que siquiera se pinte el esqueleto.
  2. `ProveedorDialogo` en `app/layout.tsx` carga `radix-ui` Dialog (41.7 KB) en el primer render de todas las rutas aunque no haya ningún diálogo abierto.
  3. El runtime de `next/image` (~15 KB) aparece duplicado dentro de `31n8w069bnr53.js` (`/ingreso`) y `1ulgfai1myr6u.js` (`/salon`).
- **Corrección sugerida:** Cargar `socket.io-client` con `const { io } = await import('socket.io-client')` dentro del `useEffect` de `PantallaSalon`, y cargar perezosamente (`next/dynamic`) el contenido de `DialogoActivo` solo cuando `activo !== null`.

#### M-08 — `<section>` de `/ingreso` no estira al alto de pantalla en móvil/tablet y tarjetas PIN estrechas a 1024 px
- **Ubicación:** `frontend/src/views/pantalla-ingreso.tsx:145, 163`
- **Problema:**
  1. En `< 1024 px`, `<section>` no tiene `flex-1`, dejando una franja vacía de color `--bg` al final de la pantalla en modo correo (muy visible en `390×844` y `768×1024`).
  2. En `1024×768`, la columna derecha mide `491.5 px` (`395.5 px` interiores), pero `sm:grid-cols-4` fuerza 4 tarjetas `TarjetaUsuarioPin` de apenas **91 px** de ancho sin `truncate`, apretando nombres y roles.
- **Corrección sugerida:** Añadir `flex-1` al `<section>`/`<main>` de `pantalla-ingreso.tsx:145`, y cambiar el grid de usuarios a `grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-4` con `truncate w-full text-center` en nombre y rol.

#### M-09 — Escalado en TV 4K (`3840×2160`): 15 columnas minúsculas y tipografía fija en 16 px
- **Ubicación:** `frontend/src/styles/globals.css:21, 90-95`, `frontend/src/views/pantalla-ingreso.tsx:145`
- **Problema:** `.salon-grilla` fija `minmax(220px, 1fr)` sin breakpoint para pantallas > 1920 px, generando **15 columnas de 228 px** en una TV 4K (`3840×2160`) y manteniendo el texto base en `16 px` (`clamp(..., 1rem)`). En `/ingreso`, el panel del formulario queda limitado a `700 px` (18 % del ancho 4K) con el formulario `max-w-md` (448 px) pegado arriba.
- **Corrección sugerida:** Añadir breakpoints `@media (min-width: 1920px)` (`minmax(280px, 1fr)`) y `@media (min-width: 2560px)` (`minmax(360px, 1fr)`, fuente raíz escalada a `18–20 px`) para lectura a distancia en TV.

#### M-10 — Texto de 10 px en `BarraInferior` y falta de `aria-hidden` en indicador `EN VIVO` e insignia `8`
- **Ubicación:**
  - `frontend/src/components/layout/barra-inferior.tsx:24`
  - `frontend/src/components/salon/tarjeta-mesa.tsx:107`
  - `frontend/src/components/layout/barra-lateral.tsx:54-58`
- **Problema:** `BarraInferior` usa `text-[10px]` (muy pequeño para lectura rápida en caja móvil); `tarjeta-mesa.tsx:107` omite `aria-hidden` en el punto `<i>`; y en `barra-lateral.tsx:55` la insignia numérica `8` (fija en `enlaces-nav.ts:11`) se anuncia como `"Salón 8"` sin contexto (`aria-label` o `sr-only`).
- **Corrección sugerida:** Subir a `text-[11px]` o `text-xs` en `BarraInferior`, añadir `aria-hidden` en `tarjeta-mesa.tsx:107`, y añadir `<span className="sr-only"> mesas activas</span>` junto a la insignia (conectándola a `metricas.mesasEnUso`).

#### M-11 — `CampoClave` no propaga `disabled` al botón «Mostrar» y `CampoDocumento` abrevia «Compl.»
- **Ubicación:** `frontend/src/components/ui/campos/campo-clave.tsx:39-47`, `frontend/src/components/ui/campos/campo-documento.tsx:52`
- **Problema:** Si `CampoClave` está deshabilitado (`disabled={true}`), el botón «Mostrar/Ocultar» sigue habilitado. En `CampoDocumento`, la etiqueta `"Compl."` se lee literalmente abreviada en lectores de pantalla.
- **Corrección sugerida:** Pasar `disabled={disabled}` al botón de `CampoClave` y usar `etiqueta="Complemento"` (o `<abbr title="Complemento">Compl.</abbr>`) en `CampoDocumento`.

#### M-12 — Orden DOM vs. visual (`order-3`) en `BarraSuperior` y `BarraLateral` con `title`
- **Ubicación:** `frontend/src/components/layout/barra-superior.tsx:110`, `frontend/src/components/layout/barra-lateral.tsx:64-69`
- **Problema:** En `< 1024 px`, `order-3` mueve visualmente las métricas al final del `<header>`, pero en el DOM el botón «Más métricas» precede al menú de usuario y al interruptor de tema, haciendo que `Tab` salte abajo y luego vuelva arriba (WCAG 2.4.3). En `barra-lateral.tsx:66`, el nombre completo del usuario solo existe en el atributo `title`, inaccesible en pantallas táctiles y teclado.
- **Corrección sugerida:** Mantener el orden DOM alineado al visual o evitar controles enfocables dentro de contenedores reordenados con CSS `order`. Añadir `aria-label` o texto accesible al avatar en `BarraLateral`.

---

### Bajos

#### B-01 — Título `<title>` único para toda la aplicación (WCAG 2.4.2)
- **Ubicación:** `frontend/src/app/layout.tsx:9-12`, `frontend/src/app/ingreso/page.tsx`, `frontend/src/app/(operacion)/salon/page.tsx`
- **Problema:** Todas las rutas comparten `'TACO · Billar El Junte'` sin identificar la pantalla actual.
- **Corrección sugerida:** Usar `title: { default: 'TACO · Billar El Junte', template: '%s · TACO' }` en `app/layout.tsx` y exportar `metadata = { title: 'Ingreso' }` y `metadata = { title: 'Salón' }` en cada `page.tsx`.

#### B-02 — `alt` redundante en fotos de `TarjetaMesa` y `TarjetaCompacta`
- **Ubicación:** `frontend/src/components/salon/tarjeta-mesa.tsx:94`, `frontend/src/components/salon/tarjeta-compacta.tsx:61`
- **Problema:** Las fotos son ilustrativas y preceden inmediatamente al `<h2>{mesa.nombre}</h2>`, haciendo que el lector de pantalla lea «Mesa Pool 1, encabezado nivel 2 Pool 1» en las 60 tarjetas.
- **Corrección sugerida:** Usar `alt=""` en las fotos decorativas de tarjeta para evitar repetición innecesaria.

#### B-03 — Generación frágil de `id` en `Campo` y `id` fijo en `CampoPin`
- **Ubicación:** `frontend/src/components/ui/campo.tsx:13`, `frontend/src/components/ui/campos/campo-pin.tsx:30`
- **Problema:** `etiqueta.replace(/\s+/g, '-').toLowerCase()` y `'campo-pin'` pueden producir `id` duplicados si hay dos formularios o campos con la misma etiqueta en pantalla, rompiendo `<label htmlFor>` y `aria-describedby`.
- **Corrección sugerida:** Usar `const idAuto = useId(); const idCampo = id ?? idAuto;` de React en ambos componentes.

#### B-04 — `DialogoActivo` sin `e.preventDefault()` en `onOpenAutoFocus` y sin scroll ante mensajes largos
- **Ubicación:** `frontend/src/components/ui/dialogo.tsx:100-108, 154-160`
- **Problema:** `onOpenAutoFocus` llama `.focus()` sin `e.preventDefault()` (Radix puede sobreescribir el foco) y `Dialog.Content` usa `overflow-hidden` sin `max-h-[calc(100dvh-2rem)] overflow-y-auto`, pudiendo recortar los botones en pantallas horizontales bajas o con zoom al 200 %.
- **Corrección sugerida:** Recibir `(e)` y llamar `e.preventDefault()` antes de enfocar `refCancelar.current`, y añadir `max-h-[calc(100dvh-2rem)] overflow-y-auto` al contenedor del diálogo.

#### B-05 — `Boton` sin estilo visual para estado `disabled` y `ProveedorSesion` sin `useMemo`
- **Ubicación:** `frontend/src/components/ui/boton.tsx:24-34`, `frontend/src/components/providers/contexto-sesion.tsx:26-31`
- **Problema:** Los botones deshabilitados (`enviando`) no cambian de apariencia visual (`disabled:opacity-50 disabled:cursor-not-allowed`). En `ProveedorSesion`, el objeto `valor` se recrea en cada render.
- **Corrección sugerida:** Añadir `disabled:cursor-not-allowed disabled:opacity-50` en `boton.tsx` y memorizar `valor` con `useMemo` en `contexto-sesion.tsx`.

#### B-06 — Código muerto en `frontend/src/` y re-creación de callback en `CampoCodigo`
- **Ubicación:** `frontend/src/hooks/use-reloj-grilla.ts`, `frontend/src/mocks/salon.mock.ts`, `frontend/src/mocks/productos.mock.ts`, `frontend/src/components/ui/campos/campo-codigo.tsx:17`
- **Problema:** `use-reloj-grilla.ts` y los archivos de `mocks/` no se importan en ningún sitio. En `CampoCodigo`, `subirMayusculas` se recrea en cada render invalidando los `useCallback` de `useCampo`.
- **Corrección sugerida:** Retirar `use-reloj-grilla.ts` si ya fue reemplazado por `useAhoraServidor` (o refactorizarlo para el reloj de tarjetas) y envolver `subirMayusculas` en `useCallback`.

---

## 2. Tabla de contraste de colores (`frontend/src/styles/tokens.css`)

Cálculo exacto según la fórmula WCAG 2.2 de luminancia relativa sRGB ($CR = (L_1 + 0.05) / (L_2 + 0.05)$). Requisitos AA: **≥ 4.5:1** texto normal, **≥ 3.0:1** texto grande (≥ 18 pt / ≥ 14 pt negrita) y componentes UI no textuales (bordes, foco, íconos).

### Modo oscuro (`:root`)

| Primer plano | Fondo | Uso real en el código | Ratio | Requisito AA | Estado |
| --- | --- | --- | ---: | --- | :---: |
| `--txt` `#f5f5f7` | `--bg` `#000000` | Texto general, inputs, botones | **19.29:1** | ≥ 4.5:1 | ✔ |
| `--txt` `#f5f5f7` | `--sup` `#1c1c1e` | Tarjetas de mesa, panel ingreso, diálogo | **15.63:1** | ≥ 4.5:1 | ✔ |
| `--txt` `#f5f5f7` | `--ele` `#2c2c2e` | Nav activa, teclas PIN, tarjetas activas | **12.80:1** | ≥ 4.5:1 | ✔ |
| `--sec` `#8e8e93` | `--bg` `#000000` | Métricas, leyendas, caja Buscar | **6.44:1** | ≥ 4.5:1 | ✔ |
| `--sec` `#8e8e93` | `--sup` `#1c1c1e` | Etiquetas de campos, descripciones, subtítulos | **5.22:1** | ≥ 4.5:1 | ✔ |
| `--sec` `#8e8e93` | `--ele` `#2c2c2e` | Botón `fantasma` en footer diálogo, rol tarjeta PIN activa | **4.27:1** | ≥ 4.5:1 | **✘** |
| `--neon` `#ff6b00` | `--bg` `#000000` | Métrica «Por cobrar», `Boton variante="acento"` (invertido) | **7.36:1** | ≥ 4.5:1 | ✔ |
| `--neon` `#ff6b00` | `--sup` `#1c1c1e` | Chip `+MIN`, pie y monto `EXCEDIDA` | **5.96:1** | ≥ 4.5:1 | ✔ |
| `--libre` `#00e35a` | `--sup` `#1c1c1e` | Chip `LIBRE` (11 px bold) | **9.83:1** | ≥ 4.5:1 | ✔ |
| `--ocupada` `#ff1a12` | `--sup` `#1c1c1e` | Chip `OCUPADA` (11 px), errores `Campo`/`CampoPin` en `/ingreso` | **4.38:1** | ≥ 4.5:1 | **✘** |
| `--bg` `#000000` | `--ocupada` `#ff1a12` | Insignia `8` en `BarraLateral` (10 px bold) | **5.41:1** | ≥ 4.5:1 | ✔ |
| `--pausada` `#0a84ff` | `--sup` `#1c1c1e` | Chip `PAUSADA` (11 px), pie `PAUSADA` (14 px) | **4.66:1** | ≥ 4.5:1 | ✔ |
| `--reservada` `#a040ff` | `--sup` `#1c1c1e` | Chip `RESERVADA` (11 px bold) | **3.79:1** | ≥ 4.5:1 | **✘** |
| `--pano` `#0066ff` | `--bg` `#000000` | Anillo `:focus-visible`, borde/cursor PIN | **4.34:1** | ≥ 3.0:1 (UI) | ✔ |
| `--pano` `#0066ff` | `--sup` `#1c1c1e` | Anillo `:focus-visible` sobre tarjetas/paneles | **3.52:1** | ≥ 3.0:1 (UI) | ✔ |
| `--pano` `#0066ff` | `--ele` `#2c2c2e` | Anillo `:focus-visible` sobre teclas PIN / botones en `--ele` | **2.88:1** | ≥ 3.0:1 (UI) | **✘** |
| `--linf` `#48484a` | `--bg` `#000000` | Bordes de botones secundarios y caja Buscar | **2.30:1** | ≥ 3.0:1 (UI) | **✘** |
| `--linf` `#48484a` | `--sup` `#1c1c1e` | Bordes de `Campo` y botones en paneles `--sup` | **1.86:1** | ≥ 3.0:1 (UI) | **✘** |

### Modo claro (`[data-tema='claro']`)

| Primer plano | Fondo | Uso real en el código | Ratio | Requisito AA | Estado |
| --- | --- | --- | ---: | --- | :---: |
| `--txt` `#111111` | `--sup` `#ffffff` | Tarjetas de mesa, panel ingreso, diálogo | **18.88:1** | ≥ 4.5:1 | ✔ |
| `--txt` `#111111` | `--bg` `#f2f2f0` | Texto general, inputs, botones | **16.84:1** | ≥ 4.5:1 | ✔ |
| `--txt` `#111111` | `--ele` `#e9e9e6` | Nav activa, teclas PIN, tarjetas activas | **15.52:1** | ≥ 4.5:1 | ✔ |
| `--sec` `#5c5c60` | `--sup` `#ffffff` | Etiquetas de campos, descripciones | **6.66:1** | ≥ 4.5:1 | ✔ |
| `--sec` `#5c5c60` | `--bg` `#f2f2f0` | Métricas, leyendas, caja Buscar | **5.94:1** | ≥ 4.5:1 | ✔ |
| `--sec` `#5c5c60` | `--ele` `#e9e9e6` | Botón `fantasma` en footer diálogo, rol tarjeta PIN | **5.47:1** | ≥ 4.5:1 | ✔ |
| `--neon` `#c24e00` | `--sup` `#ffffff` | Chip `+MIN`, pie y monto `EXCEDIDA` | **4.79:1** | ≥ 4.5:1 | ✔ |
| `--neon` `#c24e00` | `--bg` `#f2f2f0` | Métrica «Por cobrar» (17 px), `Boton variante="acento"` | **4.27:1** | ≥ 4.5:1 | **✘** |
| `--libre` `#008f3d` | `--sup` `#ffffff` | Chip `LIBRE` (11 px bold) | **4.20:1** | ≥ 4.5:1 | **✘** |
| `--ocupada` `#c41410` | `--sup` `#ffffff` | Chip `OCUPADA` (11 px), errores en `/ingreso` | **6.08:1** | ≥ 4.5:1 | ✔ |
| `--bg` `#f2f2f0` | `--ocupada` `#c41410` | Insignia `8` en `BarraLateral` (10 px bold) | **5.42:1** | ≥ 4.5:1 | ✔ |
| `--pausada` `#0066cc` | `--sup` `#ffffff` | Chip `PAUSADA` (11 px), pie `PAUSADA` | **5.57:1** | ≥ 4.5:1 | ✔ |
| `--reservada` `#7a2ecc` | `--sup` `#ffffff` | Chip `RESERVADA` (11 px bold) | **6.80:1** | ≥ 4.5:1 | ✔ |
| `--pano` `#0066ff` | `--sup` / `--bg` / `--ele` | Anillo `:focus-visible`, borde/cursor PIN | **4.83 / 4.31 / 3.97:1** | ≥ 3.0:1 (UI) | ✔ |
| `--linf` `#bdbdb8` | `--sup` `#ffffff` | Bordes de `Campo` y controles sobre superficie | **1.89:1** | ≥ 3.0:1 (UI) | **✘** |
| `--linf` `#bdbdb8` | `--bg` `#f2f2f0` | Bordes de botones secundarios y caja Buscar | **1.68:1** | ≥ 3.0:1 (UI) | **✘** |
| `--ocupada` `#c41410` | `rgba(0,0,0,0.7)` (foto) | Badge `EN VIVO` en `TarjetaMesa` (10 px bold, modo claro) | **2.66–3.45:1** | ≥ 4.5:1 | **✘** |
| `--pausada` `#0066cc` | `rgba(0,0,0,0.7)` (foto) | Badge `EN VIVO` en `TarjetaMesa` (10 px bold, modo claro) | **2.90–3.77:1** | ≥ 4.5:1 | **✘** |
| `--excedida` `#c24e00` | `rgba(0,0,0,0.7)` (foto) | Badge `EN VIVO` / `Operación en vivo` sobre fondo oscuro | **3.37–4.38:1** | ≥ 4.5:1 | **✘** |

---

## 3. Auditoría de formularios (`components/ui/campos/` y `/ingreso`)

- **¿Algún `type="number"`?** **No.** Ningún campo del proyecto usa `type="number"` ✔.
- **¿Enter envía el formulario en `/ingreso`?**
  - **Modo correo (`pantalla-ingreso.tsx:269-283`):** **Sí** (tiene `<form onSubmit>` y `<Boton type="submit">`).
  - **Modo PIN (`pantalla-ingreso.tsx:161-180`, `campo-pin.tsx:54-75, 158-164`):** **No** (sin `<form>`, el listener de teclado ignora `Enter` y el botón `OK` no envía).
- **¿El botón «Mostrar» de la contraseña está bien ubicado y etiquetado?**
  - En el código actual (`campo-clave.tsx:38-48`, `campo.tsx:36`) **ya está ubicado a la derecha (`adornoFinal`)**, cumple `min-h-[44px]` y usa `aria-label="Mostrar contraseña" / "Ocultar contraseña"` + `aria-pressed={visible}`. Queda pendiente añadir `min-w-0 w-full` al `<input>` en `campo.tsx:31` y propagar `disabled` al botón.

| Componente | `type` | `inputMode` | `autoComplete` | `maxLength` | Estado / Hallazgos |
| --- | --- | --- | --- | ---: | --- |
| `CampoNombre` | `text` (def.) | `text` | prop opcional | 80 | ✔ (`autoCapitalize="words"`) |
| `CampoTexto` | `text` (def.) | `text` | prop opcional | 120 / 300 | ✔ |
| `CampoCodigo` | `text` (def.) | `text` | — | 30 | ⚠ `subirMayusculas` sin `useCallback` (B-06) |
| `CampoEntero` | `text` (def.) | `numeric` (`pattern="[0-9]*"`) | — | 9 | ✔ |
| `CampoMonto` | `text` (def.) | `decimal` | — | 13 | **✘ Crítico (C-02):** multiplica ×100/×10 al tipear/borrar |
| `CampoTelefono` | `tel` | `tel` | `tel` | 8 | ✔ (recorta prefijo `591` al pegar) |
| `CampoDocumento` | `text` (def.) | `numeric` / `text` | — | 15 / 5 | ⚠ Etiqueta abreviada `"Compl."` (M-11) |
| `CampoCorreo` | `email` | `email` | `email` | 160 | **✘ Alto (A-09):** `useCampo` falla al pegar/cursor en `type="email"`; falta `autoCapitalize="none"` y `spellCheck={false}` |
| `CampoClave` | `password`/`text` | — | `current-password` (o `new-password`) | 128 | ⚠ Falta `disabled` en botón Mostrar (M-11) y `min-w-0` en `<input>` (A-11) |
| `CampoPin` | `text` (`sr-only`) | `numeric` (`pattern="[0-9]*"`) | `one-time-code` | 6 | **✘ Alto (A-04, A-10):** Enter y `OK` no envían; listener global de `keydown`; `sr-only` enfocable; `id` fijo |

---

## 4. Tabla de tamaños de pantalla (análisis estático CSS y layout)

*Nota: Verificación calculada a partir de las reglas CSS/Tailwind y dimensiones de componentes; las capturas reales las toma el orquestador.*

| Resolución | `/ingreso` | `/salon` | Observaciones concretas |
| --- | :---: | :---: | --- |
| **360×640** | ⚠ (✔ sin desborde) | **✘** | `/ingreso`: sin scroll horizontal, pero `<section>` no tiene `flex-1` (franja vacía en modo correo) y `<input>` de `CampoClave` sin `min-w-0` va al límite. `/salon`: el bloque Usuario+Tema hace wrap al borde izquierdo y el menú desplegable (`right-0 min-w-[14rem]`) queda **126 px cortado fuera de pantalla** (C-03); `BarraInferior` usa `10 px`; `TarjetaMesa` descarga imagen `50vw` para columna `100vw`. |
| **390×844** | ⚠ (✔ sin desborde) | **✘** | `/ingreso`: sin scroll horizontal; franja inferior vacía en modo correo por falta de `flex-1`. `/salon`: mismo recorte del menú de usuario a la izquierda al hacer wrap en `BarraSuperior` (C-03). |
| **768×1024** | ⚠ (✔ sin desborde) | **✘** | `/ingreso`: sin scroll horizontal; espacio inferior vacío por falta de `flex-1`. `/salon`: las 4 tarjetas compactas (`sm:flex-row` sin `flex-wrap`) quedan en `172 px` cada una (62 px de área de texto), **aplastando el título a 0 px y cortando el `<Chip>`** (C-04). |
| **1024×768** | **✘** | **✘** | `/ingreso`: `sm:grid-cols-4` dentro de una columna de `395 px` deja tarjetas de usuario PIN de **91 px** sin `truncate` (M-08). `/salon`: tarjetas compactas en `210 px` aplastan el título junto al chip (C-04); barra de filtros `lg:flex-row` sin `lg:flex-wrap` comprime la leyenda a `127 px` (A-11). |
| **1366×768** | ✔ | ✔ | `/ingreso`: columna derecha de `656 px`, 4 tarjetas PIN de `132 px`, sin cortes. `/salon`: barra superior en 1 línea (`1230 px` útiles), grilla de 5 columnas de `233 px`, 4 compactas de `295 px` (Nota: con ≥ 6 compactas fallaría sin `flex-wrap`/grid). |
| **1920×1080** | ✔ | ✔ | `/ingreso`: panel de `700 px` + hero de `1220 px`, sin cortes. `/salon`: grilla de 7 columnas de `238 px`, se activan tamaños `min-[1920px]:*`; sin scroll horizontal ni recortes. |
| **3840×2160** | ⚠ | ⚠ | Sin cortes ni scroll horizontal, pero diseño no optimizado para TV 4K: `/ingreso` limita el panel a `700 px` (18 % de ancho) y `/salon` crea **15 columnas de 228 px** con texto base fijo en `16 px` (M-09). |

---

## 5. Compatibilidad de navegadores (Chrome, Edge, Firefox, Safari 16 / iOS 16)

- **`.browserslistrc` (`frontend/.browserslistrc`):** `last 2 Chrome`, `last 2 Edge`, `last 2 Firefox`, `last 2 Safari`, `iOS >= 16`.
- **CSS verificado en `globals.css`, `tokens.css` y `2dahev60fgeka.css`:**
  - `container-type: inline-size` y `@container (max-width: 14rem)` (`globals.css:105, 127`): soportado en Safari/iOS 16.0+, Firefox 110+, Chrome/Edge 105+ ✔.
  - `overflow-x: clip` (`globals.css:17`, `layout-operacion.tsx:13`): soportado en Safari/iOS 16.0+, Firefox 81+, Chrome 90+ ✔.
  - `min-h-dvh` (`100dvh`): soportado en Safari/iOS 15.4+, Firefox 101+, Chrome 108+ ✔ (en iOS Safari la barra de direcciones puede producir pequeños reajustes de altura al hacer scroll).
  - `overscroll-behavior-x: contain`: soportado en Safari/iOS 16.0+, Firefox 59+, Chrome 63+ ✔ (`-webkit-overflow-scrolling: touch` es inofensivo/obsoleto desde iOS 13).
  - `:has()`: **no se usa** ✔.
  - `@property` y `color-mix(in oklab, ...)` generados por Tailwind v4: tienen fallbacks (`@layer properties` y `#ffffffd9`) en el CSS actual, pero **Tailwind v4 ignora `.browserslistrc`** y apunta a Safari 16.4+ (ver hallazgo A-12).
- **APIs JS con incompatibilidad o fallo cross-browser:**
  - `selectionStart` / `setSelectionRange` en `<input type="email">` (`use-campo.ts:26, 39, 50-53`): **falla en los 4 navegadores** (ver A-09).
  - `toLocaleTimeString('es-BO', { hour12: false })` (`utils/fecha.ts:8, 18`): devuelve **`"24:xx"` a medianoche** en Chrome/Edge/Safari/Firefox; debe usarse `hourCycle: 'h23'` (ver M-06).

---

## 6. Rendimiento y tamaño de paquetes (`frontend/.next/`)

### Inventario exacto de chunks emitidos (`frontend/.next/static/chunks/`)

Total emitido: **936 563 B (~914.6 KiB)** en 15 chunks JS (902 807 B) + 1 chunk CSS (33 756 B).

| Archivo | Tamaño exacto | Tipo / Rol | Contenido principal |
| --- | ---: | --- | --- |
| `1dz6t4xtx62-v.js` | **229 179 B** | JS (`rootMainFiles`) | React DOM reconciler + hidratación App Router |
| `43vtzduebrzud.js` | **160 167 B** | JS (`rootMainFiles`) | Next.js App Router client / segment cache |
| `3mnn5fe85jvp9.js` | **131 962 B** | JS (`/ingreso` + `(operacion)`) | **Zod v4 completo** (sin uso real en cliente), `Icono`, `api.ts`, `useQuery` |
| `0cz1d0mv5g_q7.js` | **112 596 B** | JS (`polyfillFiles`, `noModule`) | Polyfills legacy (no se descarga en navegadores modernos) |
| `2u5y-aty46wzy.js` | **59 742 B** | JS (`/salon`) | **`socket.io-client`** síncrono + `PantallaSalon` + `tarifa.rule.ts` |
| `0usdbqk0ajhvb.js` | **41 685 B** | JS (`app/layout`) | `radix-ui` Dialog + `ProveedorDialogo` |
| `2dahev60fgeka.css` | **33 756 B** | CSS (global) | `@font-face` (3 fuentes), Tailwind v4, `tokens.css`, `globals.css` |
| `0xd0b1r68mce5.js` | **31 478 B** | JS (`rootMainFiles`) | React 19 / ReactDOM / navigation |
| `31n8w069bnr53.js` | **27 833 B** | JS (`/ingreso`) | `PantallaIngreso`, campos y `next/image` (duplicado) |
| `2h9hqfwm6pvqf.js` | **25 437 B** | JS (`(operacion)/layout`) | `ClienteLayoutOperacion`, barras, `next/link`, campos |
| `3w87jy_s09sad.js` | **17 108 B** | JS (`app/layout`) | `Boton` + `@tanstack/query-core` |
| `1ulgfai1myr6u.js` | **15 072 B** | JS (`/salon`) | `next/image` (duplicado respecto a `31n8w069bnr53.js`) |
| `0_dok_i8xs9g_.js` | **14 092 B** | JS (`app/layout`) | `LayoutRouter` |
| `2-pysd61vrbpn.js` | **13 803 B** | JS (`rootMainFiles`) | Error/redirect boundaries |
| `1arwz56ihup3r.js` | **12 478 B** | JS (`app/layout`) | `ProveedorConsultas` + `ProveedorTema` |
| `turbopack-3-r_4cye4txx5.js` | **10 175 B** | JS (`rootMainFiles`) | Runtime Turbopack |

- **Carga JS inicial (navegadores modernos, sin `noModule`):**
  - Base común (`rootMainFiles` + `app/layout`): **530 165 B** (~517.7 KiB)
  - **`/ingreso`:** **689 960 B** (~673.8 KiB JS) + 33 756 B CSS
  - **`/salon`:** **762 378 B** (~744.5 KiB JS) + 33 756 B CSS
- **Resumen de mejoras de rendimiento priorizadas:**
  1. Desacoplar `CAMPOS`/`filtrarCampo` de Zod en `shared/` (**-100 KB** inmediatos en `/ingreso` y `/salon`, A-06).
  2. Eliminar el re-renderizado global de 1 s en `PantallaSalon` y cachear `Intl.DateTimeFormat` en `tarifa.rule.ts` (resuelve cuello de botella de CPU y GC con 60 mesas, C-01).
  3. Importar `socket.io-client` dinámicamente en `useEffect` y diferir el contenido de `DialogoActivo` (M-07).
  4. Quitar los 3 pesos sin usar de `Bricolage_Grotesque` (`200`, `400`, `600`, M-05) y corregir `sizes`/`priority` en imágenes (M-04).

---

## 7. Cumplimiento de reglas de diseño (`AGENTS.md`)

| Regla (`AGENTS.md` #7 y #8) | Estado | Evidencia |
| --- | :---: | --- |
| Sin Inter / Geist / Space Grotesk | **✔** | Usa `Bricolage Grotesque`, `Atkinson Hyperlegible Next` y `Chivo Mono` (`fuentes.ts`). |
| Sin degradados | **✔** | Cero `linear-gradient` / `radial-gradient` / `bg-gradient-*` en todo `frontend/src/`. |
| Sin emojis | **✔** | Cero emojis; usa íconos SVG propios (`icono.tsx`) y tipografía sobria (`·`, `—`, `…`). |
| Sin glassmorphism | **✔** | Cero `backdrop-blur` / `backdrop-filter`; solo fondos sólidos y velos planos `rgba(0,0,0,…)`. |
| Sin paleta violeta-negro | **✔** | Base negro/grafito + naranja neón (`--neon`) y azul paño (`--pano`); púrpura limitado a estado `RESERVADA`. |
| Sin animaciones en todo + `prefers-reduced-motion` | **✔** | Solo `pulso-estado-mesa` y `animate-pulse` en esqueleto, ambos cubiertos por `prefers-reduced-motion: reduce` (`tokens.css:77-86`, `globals.css:157-161`). |
| Mensajes y confirmaciones centrados en diálogo (sin avisos laterales) | **✔** | `ProveedorDialogo` (`dialogo.tsx`) centrado con Radix Dialog; sin librerías de toasts. |
| Objetivos táctiles ≥ 44 px | **✘** | Fallan los botones de cambio de modo en `pantalla-ingreso.tsx:196-218` (~20 px, A-05) y el build desplegado `.next` aún tiene botones de 34 px en `TarjetaMesa` (C-05). |
| Idioma español (`lang="es"`) | **✔** | `<html lang="es">` en `app/layout.tsx:21`, interfaz y código en español. |
