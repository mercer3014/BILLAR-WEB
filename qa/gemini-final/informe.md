# Auditoría QA Final — Accesibilidad, Validación de Campos, Responsive y Diseño

- **Proyecto:** TACO (Billar El Junte) — `@taco/frontend` (Next.js 16.4.6, React 19.3.1, Tailwind CSS 4.3.5)
- **Encargo:** `docs/encargos/22-qa-final-accesibilidad.md`
- **Alcance y metodología:** Auditoría estática exhaustiva mediante lectura directa de código sobre todos los archivos de `frontend/src/` (rutas `app/`, 9 vistas `views/`, componentes de `ui/`, `layout/`, `theme/`, `providers/`, `salon/`, `caja/`, `productos/`, `clientes/`, `reportes/`, `ajustes/`, `hooks/`, `utils/`, `styles/`) y su contraste contra los esquemas de `shared/src/schemas/` y `AGENTS.md`. *No se ejecutaron comandos de terminal ni se modificó la aplicación.*
- **Fecha:** 2026-11-29

---

## Resumen ejecutivo

### Estado del informe anterior (`qa/gemini/informe.md` — 35 hallazgos)

| Severidad previa | Total | Corregidos | Parciales | Abiertos |
| --- | ---: | ---: | ---: | ---: |
| **Crítica** (`C-01`…`C-05`) | 5 | 4 | 0 | 1 (`C-05` build `.next` pendiente) |
| **Alta** (`A-01`…`A-12`) | 12 | 6 | 4 | 2 (`A-06`, `A-12`) |
| **Media** (`M-01`…`M-12`) | 12 | 2 | 5 | 5 |
| **Baja** (`B-01`…`B-06`) | 6 | 4 | 0 | 2 |
| **Total** | **35** | **16** | **9** | **10** |

### Hallazgos nuevos detectados en las pantallas y diálogos incorporados

| Severidad | Cantidad | Temas principales |
| --- | ---: | --- |
| **Crítica** | 3 | Tokens CSS inexistentes (`--accion`, `--fondo`) dejan **invisibles** los gráficos SVG y sin fondo los filtros de `/reportes`; `CampoTexto` (`nombreCosa`) **bloquea `:`** haciendo ineditable la hora `HH:mm` en Sucursal y Tarifas; `CampoNombre` (`nombrePersona`) **bloquea dígitos `0-9`** en nombres de mesas, zonas, dispositivos, tarifas, sucursal, negocio y roles |
| **Alta** | 9 | Gráficos SVG de Reportes sin alternativa textual real (`role="img"` oculta `<title>`) ni leyenda/eje X; `CampoCorreo` impone `autoComplete="username"` en Clientes, Proveedores y Usuarios (y `CampoClave` omite `new-password` en Nuevo usuario); doble `<h1>` en `/productos`, `/reportes` y `/ajustes`; falta confirmación antes de desactivar usuarios o forzar cambio de clave; envío silencioso sin errores inline en varios diálogos de Ajustes; `<input>` crudo en buscador de `/productos`; contraste 3.93:1 de `--ocupada` sobre `--ele` en modo oscuro; `border-[var(--lin)]` (< 2:1) en filtros de Reportes; `CampoDocumento` impide ingresar Pasaporte/CEX alfanuméricos |
| **Media** | 11 | Botones repetidos sin contexto accesible en Productos, Clientes, Reservas y Ajustes; `tablist`/`tab` sin `tabpanel`/`aria-controls`/teclas de flecha en Productos y Clientes; `TablaReporte` sin `aria-sort` y encabezados desalineados; `CampoTexto` bloquea `&`, `!`, `:` en Razón Social y Encabezado/Pie de ticket; `CampoPin` renderiza teclado completo en media columna dentro de un diálogo; controles sin `disabled` ni bloqueo de cierre durante envíos en Productos/Ajustes; doble montaje móvil+escritorio en `/ajustes`; `CampoEntero` en Tarifas/Sucursal resetea al borrar; falta `noValidate` en Productos/Ajustes y fecha sin `<input type="date">` en Bitácora; `DialogoCierre` paso 2 sin botón «Cancelar»; `claveRef.current = null` en `catch` de `DialogoCobrarFiado` pierde la clave de idempotencia |
| **Baja** | 6 | Clase CSS inexistente `titulo-sm` y texto técnico «backend» en `SeccionTarifas`; `SeccionSucursal` y `SeccionTicket` sin `<form>` (Enter no guarda) y `<img>` crudo en Sucursal; `DialogoActivo` sin `flex-wrap` en footer; `DialogoKardex` instancia `Intl.DateTimeFormat` por fila; saltos de encabezado `h2 → h4` en tickets y `h1 → h3` en Caja; `maxLength` HTML desalineado del recorte JS en motivos/referencias |

---

## 1. Estado de cada hallazgo anterior (`C-01`…`B-06`)

| ID | Estado | Evidencia actual (`archivo:línea`) | Detalle |
| --- | :---: | --- | --- |
| **C-01** | **Corregido** | `frontend/src/hooks/use-ahora-servidor.ts:29-36`, `frontend/src/components/salon/tarjeta-mesa-viva.tsx:13-28`, `frontend/src/components/salon/tarjeta-compacta.tsx:46-52`, `shared/src/rules/tarifa.rule.ts:110-127` | `useAhoraServidor` usa `useSyncExternalStore` con `instanteDeCalculo` (solo redibuja al cambiar el minuto cobrable), ambas tarjetas están memorizadas con `memo` e `Intl.DateTimeFormat` se cachea por zona horaria. |
| **C-02** | **Corregido** | `frontend/src/components/ui/campos/campo-monto.tsx:23-66`, `frontend/src/utils/monto-campo.ts:12-42` | `CampoMonto` mantiene `borrador` local durante la edición, formatea en `onBlur` y `parsearMontoCampo` preserva el punto decimal de `filtrarCampo`. |
| **C-03** | **Corregido** | `frontend/src/components/layout/barra-superior.tsx:70`, `frontend/src/components/layout/menu-usuario.tsx:43-97`, `frontend/src/components/layout/clases-menu.ts:2-6` | El bloque derecho usa `ml-auto` y el menú usa Radix `DropdownMenu` con `align="end"`, `collisionPadding={8}` y `max-w-[calc(100vw-1rem)]`. |
| **C-04** | **Corregido** | `frontend/src/views/pantalla-salon.tsx:367` | La sección de salas y consumo usa `grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4`. |
| **C-05** | **Abierto** | `frontend/.next/server/app-paths-manifest.json:1-7` | El artefacto `.next/` en disco sigue desactualizado: solo contiene `/`, `/ingreso` y `/salon` (faltan las 6 rutas nuevas). Debe recompilarse antes de desplegar o capturar pantallas. |
| **A-01** | **Corregido** | `frontend/src/styles/tokens.css:10,14,17,45,46,48` | Se actualizaron `--sec` (`#98989f`), `--ocupada` (`#ff3b30`), `--reservada` (`#b56bff`), `--libre` (`#007a33`) y `--neon`/`--excedida` (`#a84200`). Todos cumplen ≥ 4.5:1 sobre `--bg` y `--sup` (ver nuevo hallazgo **N-A07** para `--ocupada` sobre `--ele`). |
| **A-02** | **Corregido** | `frontend/src/styles/tokens.css:19`, `frontend/src/styles/globals.css:116-118`, `frontend/src/views/pantalla-ingreso.tsx:143` | Se definió `--sobre-foto: #f5f5f7` (7.78:1 mínimo). Deuda menor: `tarjeta-mesa.tsx:123` sigue aplicando `style={{ color: 'var(--c)' }}` y depende del `!important` de `globals.css:117`. |
| **A-03** | **Corregido** | `frontend/src/styles/tokens.css:8,11,41` | `--linf` (`#68686d` / `#8c8c87`) alcanza ≥ 3.01:1 sobre `--bg`/`--sup` y `--pano` (`#2b82ff` / `#0066ff`) alcanza ≥ 3.81:1 sobre `--ele`. Ver nuevo hallazgo **N-A08** para `border-[var(--lin)]` en Reportes y `--linf` sobre `--ele`. |
| **A-04** | **Corregido** | `frontend/src/components/ui/campos/campo-pin.tsx:14,75-81,98-101,187`, `frontend/src/views/pantalla-ingreso.tsx:349` | `CampoPin` admite `onConfirmar`, conectado tanto a `Enter` como a la tecla `OK`. |
| **A-05** | **Corregido** | `frontend/src/views/pantalla-ingreso.tsx:224-252,334` | Los enlaces de 20 px se reemplazaron por `SelectorModo` (`min-h-[44px]`) y `<Boton>` (`min-h-[44px]`). |
| **A-06** | **Abierto** | `shared/src/schemas/campos.schema.ts:1`, `frontend/src/hooks/use-campo.ts:4`, `frontend/src/components/ui/campos/campo-pin.tsx:4` | Aunque Zod ahora sí se usa en `/cambiar-clave`, Productos, Clientes y Ajustes, `CAMPOS` y `filtrarCampo` siguen acoplados a `zod` en `campos.schema.ts`, arrastrando Zod v4 completo a `/ingreso` y `/salon` donde no se invoca. |
| **A-07** | **Corregido** | `frontend/src/components/layout/menu-usuario.tsx:43-105`, `frontend/src/components/layout/dialogo-registrar-equipo.tsx:12-92`, `frontend/src/components/layout/selector-sucursal.tsx:13-85` | `MenuUsuario` usa Radix `DropdownMenu` con `aria-label` completo, «Registrar este equipo» pasó a un diálogo centrado y `SelectorSucursal` renderiza `<p>` o `DropdownMenu.RadioGroup`. |
| **A-08** | **Parcial** | `frontend/src/components/salon/tarjeta-mesa.tsx:135,145,160,171,220-225`, `frontend/src/views/pantalla-salon.tsx:330-334` | **Corregido** en `TarjetaMesa` y `TarjetaCompacta` (`aria-label` con nombre de mesa y botón estirado de apertura). **Abierto:** el falso buscador `<div ...>Buscar /</div>` sigue sin interactividad en `pantalla-salon.tsx:330-334` (y el patrón de botones repetidos sin contexto reaparece en pantallas nuevas: ver **N-M01**). |
| **A-09** | **Parcial** | `frontend/src/components/ui/campos/campo-correo.tsx:33-35`, `frontend/src/hooks/use-campo.ts:45-56` | **Corregido:** `CampoCorreo` añadió `autoCapitalize="none"`, `autoCorrect="off"`, `spellCheck={false}`. **Abierto:** `use-campo.ts:47-53` sigue llamando `e.preventDefault()` y usando `selectionStart ?? valor.length`, que en `<input type="email">` siempre es `null` y pega al final en lugar de reemplazar selección. |
| **A-10** | **Parcial** | `frontend/src/components/ui/campos/campo-pin.tsx:65-67,109-158` | **Corregido:** el `keydown` global ya ignora eventos si hay `[role="dialog"], [role="alertdialog"]` o foco en otro input. **Abierto:** `<input className="sr-only">` (`líneas 109-128`) sigue recibiendo Tab sin foco visible (WCAG 2.4.7) y los 4 botones de dígito (`líneas 139-158`) carecen de `tabIndex={-1}`. |
| **A-11** | **Parcial** | `frontend/src/components/ui/campo.tsx:32`, `frontend/src/views/pantalla-salon.tsx:272` | **Corregido:** `<input>` en `Campo` ya tiene `w-full min-w-0 flex-1`. **Abierto:** `pantalla-salon.tsx:272` mantiene `lg:flex-row` sin `lg:flex-wrap`, comprimiendo la leyenda a 1024 px. |
| **A-12** | **Abierto** | `frontend/.browserslistrc:5`, `frontend/src/components/reportes/mapa-calor-mesas.tsx:44` | `.browserslistrc` sigue en `iOS >= 16` mientras Tailwind v4 apunta a Safari 16.4+. Ahora se agrava porque `MapaCalorMesas` usa `color-mix(in srgb, ...)` sin fallback, roto en iOS Safari 16.0–16.1. |
| **M-01** | **Corregido** | `frontend/src/styles/globals.css:5-32`, `frontend/src/components/ui/campo.tsx:24` | Los estilos base están en `@layer base` y `Campo` dibuja un único anillo de foco `focus-within:outline-2`. |
| **M-02** | **Parcial** | `frontend/src/views/pantalla-ingreso.tsx:144,164,176`, `frontend/src/views/pantalla-salon.tsx:363`, `frontend/src/components/layout/layout-operacion.tsx:14-22` | **Corregido:** `/ingreso` ya usa `<main>` y un solo `<h1>`. **Abierto:** falta enlace «Saltar al contenido» en `LayoutOperacion`; `pantalla-salon.tsx:363` usa `<span>` en lugar de `<h2>`; `pantalla-ingreso.tsx:144` coloca un `<h2>` antes del `<h1>`; y aparecieron dobles `<h1>` en 3 pantallas nuevas (ver **N-A03**). |
| **M-03** | **Abierto** | `frontend/src/components/salon/tarjeta-mesa.tsx:101-102`, `frontend/src/components/ui/campos/campo-pin.tsx:188,216`, `frontend/src/components/ui/boton.tsx:22,25` | Siguen coexistiendo clases en conflicto (`bg-[var(--sup)]` + `bg-[var(--ele)]`, `bg-[var(--ele)]` + `bg-[var(--txt)]`, `min-h-[44px]` + `min-h-[56px]`) en lugar de ternarios excluyentes. |
| **M-04** | **Parcial** | `frontend/src/views/pantalla-ingreso.tsx:118-129`, `frontend/src/components/salon/tarjeta-mesa.tsx:114` | **Corregido:** en `/ingreso` la imagen ahora es visible en móvil con `sizes="(max-width: 1024px) 100vw, 55vw"`. **Abierto:** `tarjeta-mesa.tsx:114` sigue declarando `(max-width: 640px) 50vw` aunque `.salon-grilla` es 1 columna (`100vw`) bajo 480 px. |
| **M-05** | **Abierto** | `frontend/src/styles/fuentes.ts:11,18` | `Bricolage_Grotesque` sigue cargando pesos no usados (`200`, `400`, `600`) y `Atkinson_Hyperlegible_Next` sigue sin peso `600` pese al uso extensivo de `font-semibold`. |
| **M-06** | **Corregido** | `frontend/src/utils/fecha.ts:9,20,32`, `frontend/src/components/layout/barra-superior.tsx:73` | Se usa `hourCycle: 'h23'` en toda `fecha.ts` y `dateTime={hora || undefined}` en `BarraSuperior`. |
| **M-07** | **Abierto** | `frontend/src/views/pantalla-salon.tsx:5`, `frontend/src/hooks/use-tiempo-real.ts:4`, `frontend/src/app/layout.tsx:6` | `socket.io-client` sigue importándose síncronamente en el nivel superior (ahora también en `use-tiempo-real.ts` para Caja y Clientes) y `ProveedorDialogo` carga Radix Dialog en todas las rutas. |
| **M-08** | **Parcial** | `frontend/src/views/pantalla-ingreso.tsx:164,344,380-381` | **Corregido:** `<main>` tiene `flex-1` y el grid PIN cambió a `sm:grid-cols-3`. **Abierto menor:** `TarjetaUsuarioPin` (`líneas 380-381`) sigue sin `truncate max-w-full` en nombre y rol. |
| **M-09** | **Abierto** | `frontend/src/styles/globals.css:23,93-98` | Sin breakpoints para TV 4K (`>= 2560px`): `.salon-grilla` sigue generando 15 columnas estrechas con fuente base limitada a 16 px (`1rem`). |
| **M-10** | **Parcial** | `frontend/src/components/layout/barra-lateral.tsx:57-61`, `frontend/src/components/layout/barra-inferior.tsx:24`, `frontend/src/components/salon/tarjeta-mesa.tsx:125` | **Corregido:** la insignia de `BarraLateral` es dinámica con `<span className="sr-only"> mesas en uso</span>`. **Abierto:** `BarraInferior` sigue en `text-[10px]` y `tarjeta-mesa.tsx:125` omite `aria-hidden` en el punto `<i>`. |
| **M-11** | **Parcial** | `frontend/src/components/ui/campos/campo-clave.tsx:50`, `frontend/src/components/ui/campos/campo-documento.tsx:52` | **Corregido:** `CampoClave` propaga `disabled` al botón Mostrar. **Abierto:** `CampoDocumento` sigue usando la etiqueta abreviada `"Compl."`. |
| **M-12** | **Abierto** | `frontend/src/components/layout/barra-superior.tsx:44-58`, `frontend/src/components/layout/barra-lateral.tsx:68-73` | `BarraSuperior` mantiene `order-3` con botón interactivo antes de `MenuUsuario`/`InterruptorTema` en el DOM (salto de Tab en móvil, WCAG 2.4.3), y el avatar de `BarraLateral` sigue exponiendo el nombre solo en `title`. |
| **B-01** | **Corregido** | `frontend/src/app/layout.tsx:10`, todos los `page.tsx` | Plantilla `%s · TACO` y `metadata.title` propio en cada ruta (`/ingreso`, `/cambiar-clave`, `/salon`, `/caja`, `/productos`, `/clientes`, `/reportes`, `/ajustes`, `not-found`). |
| **B-02** | **Abierto** | `frontend/src/components/salon/tarjeta-mesa.tsx:112`, `frontend/src/components/salon/tarjeta-compacta.tsx:105`, `frontend/src/views/pantalla-productos.tsx:291` | Fotos ilustrativas de tarjetas siguen llevando `alt` redundante justo antes del `<h2>` con el mismo nombre. |
| **B-03** | **Corregido** | `frontend/src/components/ui/campo.tsx:13`, `frontend/src/components/ui/campos/campo-pin.tsx:35` | Ambos usan `useId()` de React. |
| **B-04** | **Corregido** | `frontend/src/components/ui/dialogo.tsx:28-32,112-116` | `DialogoActivo` ya llama `e.preventDefault()` y todos los diálogos tienen `max-h-[calc(100dvh-2rem)] overflow-y-auto`. Ver detalle menor **N-B03** (`flex-wrap` faltante en `DialogoActivo:122`). |
| **B-05** | **Corregido** | `frontend/src/components/ui/boton.tsx:24`, `frontend/src/components/providers/contexto-sesion.tsx:19` | `Boton` ya estiliza `disabled` y `ProveedorSesion` usa `useMemo`. |
| **B-06** | **Abierto** | `frontend/src/hooks/use-reloj-grilla.ts`, `frontend/src/mocks/*`, `frontend/src/views/pantalla-modulo-pendiente.tsx`, `frontend/src/constants/modulos-pendientes.ts`, `frontend/src/components/ui/campos/campo-codigo.tsx:17` | Siguen existiendo archivos sin importar (ahora se suman `pantalla-modulo-pendiente.tsx` y `modulos-pendientes.ts` vacío) y `subirMayusculas` en `CampoCodigo` sin `useCallback`. |

---

## 2. Hallazgos nuevos por severidad

### Críticos

#### N-C01 — Tokens CSS inexistentes (`--accion` y `--fondo`) rompen los gráficos SVG y controles de `/reportes`
- **Ubicación:**
  - `frontend/src/components/reportes/grafico-barras-metodos.tsx:50` (`fill="var(--accion)"`)
  - `frontend/src/components/reportes/mapa-calor-mesas.tsx:44` (`fill="color-mix(in srgb, var(--accion) ...)"`)
  - `frontend/src/views/pantalla-reportes.tsx:131, 330` (`bg-[var(--fondo)]`)
  - Referencia de tokens reales: `frontend/src/styles/tokens.css:3-55`
- **Problema:** En `tokens.css` **no existen** las variables `--accion` ni `--fondo` (los tokens reales son `--neon` / `--pano` y `--bg`; `@theme inline` define `--color-fondo`, no `--fondo`). Como resultado:
  1. En `GraficoBarrasMetodos`, las barras confirmadas tienen `fill` inválido/indefinido (en SVG cae al negro por defecto `#000000`, volviéndose **invisibles sobre el fondo `--bg: #000000` en modo oscuro**).
  2. En `MapaCalorMesas`, `color-mix(in srgb, var(--accion) ..., transparent)` se resuelve como valor inválido: **el mapa de calor completo no pinta las celdas**.
  3. En `PantallaReportes`, el `<select>` de sucursal y los `<input type="date">` quedan con fondo transparente (`var(--fondo)` no resuelto).
- **Corrección exacta:**
  - En `grafico-barras-metodos.tsx:50`, cambiar `fill="var(--accion)"` por `fill="var(--neon)"`.
  - En `mapa-calor-mesas.tsx:44`, reemplazar `fill={...}` por `fill="var(--neon)"` y `fillOpacity={Number(opacidad.toFixed(2))}` (esto además elimina `color-mix()` y garantiza compatibilidad total con iOS Safari 16.0+, ver `A-12`).
  - En `pantalla-reportes.tsx:131, 330`, cambiar `bg-[var(--fondo)]` por `bg-[var(--bg)]` y `border-[var(--lin)]` por `border-[var(--linf)]`.

#### N-C02 — `CampoTexto` (`nombreCosa`) bloquea el carácter `:` y rompe la edición de horas `HH:mm` en Ajustes
- **Ubicación:**
  - `frontend/src/components/ajustes/seccion-sucursal.tsx:121` (`Corte de jornada (HH:mm)`)
  - `frontend/src/components/ajustes/seccion-tarifas.tsx:307-326` (`Desde (HH:mm)` y `Hasta (HH:mm)`)
  - Reglas contrastadas: `shared/src/schemas/campos.schema.ts:14` y `shared/src/schemas/sucursal.schema.ts:21` (`horaSchema`)
- **Problema:** `CampoTexto` usa por defecto `variante="nombreCosa"`, cuya expresión regular `/[0-9A-Za-zÁÉÍÓÚÜÑáéíóúüñ .,\-/()#ºª]/` **descarta el carácter `:`**. Al teclear o editar `"06:00"`, `"08:00"` o `"02:00"`, `filtrarCampo` elimina los dos puntos y produce `"0600"`, lo cual **siempre falla** contra `horaSchema` (`/^([01]\d|2[0-3]):[0-5]\d$/`, «Escribe la hora como HH:mm»). El usuario queda bloqueado sin poder guardar cambios de horario.
- **Corrección exacta:** Reemplazar esos tres campos por `<input type="time">` nativo estilizado con `<label>` visible, `min-h-[44px]`, `border-[var(--linf)]`, `bg-[var(--bg)]`, `aria-invalid` y `aria-describedby` (igual que `dialogo-reserva.tsx:355-395`), o crear un componente `CampoHora` reutilizable en `components/ui/campos/`.

#### N-C03 — `CampoNombre` (`nombrePersona`) bloquea todos los dígitos `0-9` en nombres de mesas, zonas, dispositivos, tarifas, sucursales, negocio y roles
- **Ubicación:**
  - `frontend/src/components/ajustes/seccion-mesas-zonas.tsx:188` (`Nueva zona`) y `:248` (`Nombre` de mesa)
  - `frontend/src/components/ajustes/seccion-dispositivos.tsx:121` (`Nombre` de dispositivo)
  - `frontend/src/components/ajustes/seccion-sucursal.tsx:109` (`Nombre` de sucursal)
  - `frontend/src/components/ajustes/seccion-tarifas.tsx:235` (`Nombre` de tarifa) y `:287` (`Nombre franja`)
  - `frontend/src/components/ajustes/seccion-ticket.tsx:101` (`Nombre del negocio`)
  - `frontend/src/components/ajustes/seccion-usuarios-roles.tsx:343` (`Nombre` de rol)
  - Reglas contrastadas: `shared/src/schemas/campos.schema.ts:12`, `mesas.schema.ts:15`, `zonas.schema.ts:8`, `sucursal.schema.ts:25`, `tarifas.schema.ts:21,33`, `ticket.schema.ts:9`, `usuarios.schema.ts:32`
- **Problema:** `CampoNombre` filtra con `CAMPOS.nombrePersona` (`/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .-]/`), pensado exclusivamente para nombres de personas. Al usarlo en entidades del negocio, el usuario **no puede escribir ningún número ni símbolo permitido por el backend**: no puede crear `"Pool 1"`, `"Mesa 8"`, `"Piso 2"`, `"Caja 1"`, `"Tarifa 2x1"`, `"Sucursal 2"`, `"Billar & Bar"` ni `"Cajero 1"`.
- **Corrección exacta:** Cambiar `CampoNombre` por `CampoTexto` (`variante="nombreCosa"`) en los 7 casos de mesas, zonas, dispositivos, sucursal, tarifas, franjas y roles; y `CampoTexto variante="textoLibre"` en `seccion-ticket.tsx:101` (`ticket.schema.ts:9` usa `textoLibreSchema` explícitamente para aceptar `&` y símbolos comerciales). Reservar `CampoNombre` únicamente para nombres de personas (`SeccionUsuariosRoles` líneas 303–304).

---

### Altos

#### N-A01 — Gráficos SVG de `/reportes` sin alternativa textual accesible, sin eje de horas ni leyenda
- **Ubicación:**
  - `frontend/src/components/reportes/grafico-barras-metodos.tsx:25-63`
  - `frontend/src/components/reportes/mapa-calor-mesas.tsx:22-51`
- **Problema:**
  1. Ambos `<svg>` declaran `role="img"` con un `aria-label` genérico (`"Ventas por método de pago"` y `"Ocupación por hora y día"`). Según ARIA/SVG-AAM, `role="img"` colapsa el subárbol del SVG en una sola imagen atómica, **ocultando a los lectores de pantalla todos los `<title>` y `<text>` internos**. Un usuario ciego no puede leer ningún importe ni ninguna hora pico (incumple WCAG 2.2 AA 1.1.1).
  2. `GraficoBarrasMetodos` apila barras confirmadas vs. pendientes (`--pausada`) sin leyenda visible que explique qué representa cada color, y trunca nombres > 8 caracteres (`v.nombre.slice(0, 7) + '…'`).
  3. `MapaCalorMesas` omite las etiquetas de horas (`00`…`23`) en el eje horizontal y carece de escala de intensidad; visualmente no se sabe a qué hora corresponde cada columna sin pasar el mouse sobre un `<rect>` (inaccesible en pantallas táctiles y teclado).
- **Corrección exacta:**
  - Marcar ambos `<svg>` con `aria-hidden="true"` (o enlazar `aria-describedby`) y renderizar junto a cada gráfico:
    - En `GraficoBarrasMetodos`: leyenda visible (`Confirmado` / `Pendiente`) + `<dl className="sr-only">` o tabla accesible listando método, confirmado, pendiente y total.
    - En `MapaCalorMesas`: etiquetas de hora (`00`, `03`, `06`, `09`, `12`, `15`, `18`, `21`) en el eje X, leyenda de escala (`0 min` → `{Math.round(max)} min`) y un resumen `<p className="sr-only">` o tabla colapsable/oculta con las horas pico y minutos totales por día.

#### N-A02 — `CampoCorreo` impone `autoComplete="username"` en formularios de terceros y `CampoClave` omite `new-password` en Nuevo usuario
- **Ubicación:**
  - `frontend/src/components/ui/campos/campo-correo.tsx:32` (`autoComplete="username"` fijo)
  - Usos afectados: `frontend/src/components/clientes/dialogo-cliente.tsx:179`, `frontend/src/components/productos/dialogo-proveedor.tsx:119`, `frontend/src/components/ajustes/seccion-usuarios-roles.tsx:305-306`
- **Problema:**
  1. `CampoCorreo` hardcodea `autoComplete="username"`. En `/ingreso` es correcto, pero al crear/editar un **cliente**, un **proveedor** o un **nuevo usuario**, los gestores de contraseñas de Chrome, Edge, Firefox y Safari interpretan el diálogo como un login y autocompletan o sobrescriben el usuario del cajero/propietario actual (incumple WCAG 1.3.5 Identify Input Purpose).
  2. En `seccion-usuarios-roles.tsx:306`, `<CampoClave etiqueta="Contraseña temporal">` no pasa `autoComplete="new-password"`, heredando el defecto `current-password` y provocando que el navegador rellene la contraseña del administrador.
- **Corrección exacta:**
  - En `campo-correo.tsx`, aceptar prop `autoComplete?: 'username' | 'email' | 'off'` con valor por defecto `'email'`, y pasar `autoComplete="username"` únicamente en `pantalla-ingreso.tsx:280` (y `'off'` en `seccion-usuarios-roles.tsx:305`).
  - En `seccion-usuarios-roles.tsx:306`, añadir `autoComplete="new-password"`.

#### N-A03 — Doble encabezado `<h1>` en `/productos`, `/reportes` y `/ajustes`
- **Ubicación:**
  - `frontend/src/components/layout/barra-superior.tsx:40` (`<h1 className="titulo-lg">`)
  - `frontend/src/views/pantalla-productos.tsx:79` (`<h1 className="text-xl font-semibold">Productos</h1>`)
  - `frontend/src/views/pantalla-reportes.tsx:103` (`<h1 className="text-xl font-semibold">Reportes</h1>`)
  - `frontend/src/views/pantalla-ajustes.tsx:121` (`<h1 className="titulo-lg">Ajustes</h1>`)
- **Problema:** `LayoutOperacion` ya renderiza el `<h1>` principal con el nombre del módulo en `BarraSuperior`. Estas tres pantallas renderizan un segundo `<h1>` redundante justo debajo, duplicando el título visualmente y rompiendo la jerarquía única de encabezados (WCAG 1.3.1 / 2.4.6), además de usar tipografía distinta (`text-xl font-semibold` en Productos/Reportes frente a `titulo-lg` en el resto).
- **Corrección exacta:** Eliminar los `<h1>` duplicados de `pantalla-productos.tsx:79`, `pantalla-reportes.tsx:103` y `pantalla-ajustes.tsx:121` (manteniendo solo el subtítulo/descripción o promoviendo las secciones internas como `<h2>`, tal como hacen `PantallaSalon`, `PantallaCaja` y `PantallaClientes`).

#### N-A04 — Falta confirmación antes de desactivar un usuario o forzar cambio de contraseña
- **Ubicación:** `frontend/src/components/ajustes/seccion-usuarios-roles.tsx:94-112, 238-247`
- **Problema:** Al tocar «Desactivar» o «Forzar cambio de clave» en un usuario, se ejecuta inmediatamente `cambiarEstadoUsuario` / `forzarCambioClaveUsuario` **sin diálogo de confirmación (`confirmar()`)**, cerrando las sesiones del usuario o dejándolo sin acceso por un toque accidental en tablet. (Contrastado con «Desactivar zona», «Desactivar tarifa», «Revocar dispositivo» y «Eliminar rol», que sí piden `confirmar()`.)
- **Corrección exacta:** Antes de `forzarCambioClaveUsuario` y antes de desactivar en `toggle`, invocar `await confirmar({ titulo, mensaje, confirmarTexto })` y abortar si el usuario cancela.

#### N-A05 — Envíos silenciosos y ausencia de validación inline en diálogos de Ajustes
- **Ubicación:**
  - `frontend/src/components/ajustes/seccion-dispositivos.tsx:45-46, 121` (`if (!limpio) return;`)
  - `frontend/src/components/ajustes/seccion-mesas-zonas.tsx:58-59, 113, 188, 247-304` (`if (!limpio) return;` y `if (... || !mesaNueva.codigo || !mesaNueva.nombre || !mesaNueva.tipoMesaId) return;`)
  - `frontend/src/components/ajustes/seccion-tarifas.tsx:106-128, 234-329` (sin `crearTarifaSchema.safeParse` ni `mensajeError`)
  - `frontend/src/components/ajustes/seccion-usuarios-roles.tsx:55-92, 302-372` (sin `crearUsuarioSchema`/`guardarRolSchema.safeParse` ni `mensajeError`)
- **Problema:** Si el usuario pulsa «Registrar», «Agregar zona» o «Crear» con campos vacíos, la función hace `return` silencioso sin mostrar ningún error inline ni aviso (WCAG 3.3.1 Error Identification). En Tarifas, Usuarios y Roles tampoco se validan los esquemas Zod compartidos antes de llamar al servidor ni se muestran errores por campo (`mensajeError`).
- **Corrección exacta:** Validar con `crearMesaSchema`, `crearZonaSchema`, `crearTarifaSchema`, `crearUsuarioSchema`, `guardarRolSchema` y el esquema de dispositivos en el cliente (regla 4 de `AGENTS.md`), guardar el mapa de errores por campo y pasarlo a `mensajeError` en cada componente de `components/ui/campos/`.

#### N-A06 — `<input>` crudo en el buscador de `/productos` sin `CampoTexto`, sin `maxLength` ni filtro
- **Ubicación:** `frontend/src/views/pantalla-productos.tsx:129-137`
- **Problema:** Renderiza un `<input className={CLASE_SELECT} value={busqueda} ... />` directo en lugar de usar `CampoTexto` (como sí hacen `PanelClientes`, `DialogoConsumo`, `DialogoConteo` y `BuscadorCliente`). Carece de `type="search"` o `CampoTexto`, `maxLength`, filtro de caracteres, `autoComplete="off"` y `min-w-0`. Además `<label className="min-w-[12rem] ...">` sin `max-w-full` puede forzar ancho en contenedores angostos.
- **Corrección exacta:** Reemplazar líneas 129–137 por `<div className="min-w-0 flex-1 sm:min-w-[12rem]"><CampoTexto etiqueta="Buscar" valor={busqueda} onCambio={setBusqueda} autoComplete="off" /></div>`.

#### N-A07 — Contraste insuficiente (3.93:1) de mensajes de error `--ocupada` sobre fondo `--ele` en modo oscuro
- **Ubicación:**
  - `frontend/src/styles/tokens.css:6, 14` (`--ele: #2c2c2e`, `--ocupada: #ff3b30`)
  - `frontend/src/components/salon/dialogo-consumo.tsx:297-306` (`form` con `bg-[var(--ele)]` conteniendo `CampoTexto` con error)
  - `frontend/src/components/clientes/dialogo-reserva.tsx:452-523` (bloque de seña con `bg-[var(--ele)]` conteniendo `CampoMonto`/`CampoTexto` con errores)
- **Problema:** El ajuste de `--ocupada` a `#ff3b30` alcanzó 4.80:1 sobre `--sup` (`#1c1c1e`), pero en las pantallas nuevas se colocan campos con mensajes de error `text-sm text-[var(--ocupada)]` dentro de paneles `bg-[var(--ele)]` (`#2c2c2e`). Allí el contraste baja a **3.93:1** ✘ (< 4.5:1 WCAG 1.4.3).
- **Corrección exacta:** Subir `--ocupada` en modo oscuro (`tokens.css:14`) a **`#ff5247`** (contraste **4.57:1** sobre `--ele`, **5.58:1** sobre `--sup` y **6.88:1** sobre `--bg`; y texto `--bg` `#000000` sobre `--ocupada` en la insignia de `BarraLateral` sube a **6.88:1**).

#### N-A08 — Bordes de controles con `--lin` (< 2:1) en `/reportes` y `--linf` sobre `--ele` (< 3:1)
- **Ubicación:**
  - `frontend/src/views/pantalla-reportes.tsx:131, 330` (`border-[var(--lin)]` en `<select>` y `<input type="date">`)
  - `frontend/src/styles/tokens.css:7, 8, 40, 41`
  - Controles sobre `--ele`: `dialogo-reserva.tsx:486`, `seccion-tarifas.tsx:172`, `dialogo-consumo.tsx:297`
- **Problema:**
  1. En `PantallaReportes`, el `<select>` de sucursal y los `<input type="date">` usan `border-[var(--lin)]`, que ofrece solo **1.85:1** en oscuro y **1.33:1** en claro ✘ (WCAG 1.4.11 exige ≥ 3.0:1).
  2. Sobre contenedores `--ele`, `--linf` alcanza **2.51:1** en oscuro y **2.78:1** en claro (< 3.0:1).
- **Corrección exacta:** Usar `border-[var(--linf)]` en `pantalla-reportes.tsx:131, 330` y ajustar `--linf` en `tokens.css` a `#76767c` en oscuro (3.08:1 sobre `--ele`, 3.76:1 sobre `--sup`) y `#83837e` en claro (3.08:1 sobre `--ele`, 3.74:1 sobre `--sup`, 3.34:1 sobre `--bg`).

#### N-A09 — `CampoDocumento` bloquea letras cuando el tipo de documento es `PASAPORTE` o `CEX`
- **Ubicación:**
  - `frontend/src/components/clientes/dialogo-cliente.tsx:205-232`
  - `frontend/src/components/ui/campos/campo-documento.tsx:31, 43`
  - `shared/src/schemas/campos.schema.ts:24, 77`
- **Problema:** `DialogoCliente` ofrece los tipos `CI`, `NIT`, `PASAPORTE`, `CEX` y `OTRO`, pero usa `CampoDocumento` con `inputMode="numeric"` y `CAMPOS.documento` (`/[0-9]/`), que descarta cualquier letra. Un cliente extranjero con pasaporte alfanumérico (p. ej. `AB123456`) o CEX con letras no puede registrarse con su número real.
- **Corrección exacta:** Permitir alfanumérico (`/[0-9A-Za-z-]/`, `inputMode="text"`) cuando `tipoDocumento` sea `PASAPORTE`, `CEX` u `OTRO` (tanto en `CampoDocumento` vía prop `alfanumerico?: boolean` como en `clientes.schema.ts`), manteniendo solo dígitos para `CI` y `NIT`.

---

### Medios

#### N-M01 — Botones repetidos sin nombre accesible diferenciado en Productos, Clientes, Reservas y Ajustes
- **Ubicación:**
  - `frontend/src/views/pantalla-productos.tsx:334, 380` (`Editar`), `:455, 459` (`Kardex`, `Ajustar`), `:533` (`Anular`), `:598` (`Editar`)
  - `frontend/src/components/productos/dialogo-categoria.tsx:122, 125` (`Editar`, `Eliminar`)
  - `frontend/src/components/clientes/panel-clientes.tsx:364` (`Abonar`)
  - `frontend/src/components/clientes/panel-reservas.tsx:285-317, 345-351` (`Confirmar`, `Editar`, `No asistió`, `Cancelar`, `Reservar`)
  - `frontend/src/components/ajustes/seccion-mesas-zonas.tsx:173` (`Desactivar`/`Activar`)
  - `frontend/src/components/ajustes/seccion-tarifas.tsx:155` (`Desactivar`/`Activar`)
  - `frontend/src/components/ajustes/seccion-dispositivos.tsx:93` (`Revocar`)
  - `frontend/src/components/ajustes/seccion-usuarios-roles.tsx:234, 239, 244, 270, 274, 354` (`Desbloquear`, `Forzar cambio de clave`, `Desactivar`, `Editar`, `Eliminar`, `Concedido`/`Sin conceder`)
- **Problema:** En tablas y listas con múltiples registros, todos los botones anuncian exactamente el mismo texto en lectores de pantalla sin identificar el elemento (WCAG 2.4.6 / 4.1.2). Además, en `seccion-usuarios-roles.tsx:354` los botones de permiso carecen de `aria-pressed={activo}`.
- **Corrección exacta:** Añadir `aria-label` contextual que comience por la etiqueta visible (WCAG 2.5.3), p. ej. `aria-label={`Editar ${p.nombre}`}`, `aria-label={`Anular compra N.º ${c.numero}`}`, `aria-label={`Reservar ${mesa.nombre}`}`, `aria-label={`Revocar ${d.nombre}`}`, y `aria-pressed={activo}` en los permisos de rol.

#### N-M02 — Patrón ARIA `tablist`/`tab` incompleto en `/productos` y `/clientes`, y faltante en subpestañas de Ajustes/Reportes
- **Ubicación:**
  - `frontend/src/views/pantalla-productos.tsx:89-107, 152-159`
  - `frontend/src/views/pantalla-clientes.tsx:66-100`
  - `frontend/src/views/pantalla-reportes.tsx:104-115`
  - `frontend/src/components/ajustes/seccion-usuarios-roles.tsx:179-186`
  - `frontend/src/components/ajustes/seccion-sucursal.tsx:131-155`
- **Problema:**
  1. `PantallaProductos` y `PantallaClientes` declaran `role="tablist"` y `role="tab"`, pero no renderizan `role="tabpanel"` con `id`/`aria-labelledby`, no enlazan `aria-controls`, no manejan `tabIndex={activo ? 0 : -1}` ni navegación con flechas `ArrowLeft`/`ArrowRight` (WAI-ARIA APG Tabs).
  2. El conmutador `Grilla`/`Lista` (`pantalla-productos.tsx:152-159`), los presets de fecha (`pantalla-reportes.tsx:104-115`), `Usuarios`/`Roles` (`seccion-usuarios-roles.tsx:179-186`) y las fotos (`seccion-sucursal.tsx:131-155`) no exponen `aria-pressed` ni `role="group"` con `aria-label`.
- **Corrección exacta:** Usar `Tabs` de `radix-ui` (ya instalado) en `/productos` y `/clientes`, o completar `role="tabpanel"` + `aria-controls` + `aria-labelledby` + `onKeyDown` con flechas. Añadir `role="group"`, `aria-label` y `aria-pressed` a los grupos de botones de selección.

#### N-M03 — `TablaReporte` sin `aria-sort`, encabezados desalineados y `min-w` insuficiente para 6 columnas
- **Ubicación:** `frontend/src/components/reportes/tabla-reporte.tsx:46-65`, `frontend/src/views/pantalla-reportes.tsx:273-301`
- **Problema:**
  1. Las columnas ordenables muestran `' ↑'`/`' ↓'` visualmente, pero los `<th>` carecen de `aria-sort={orden?.id === c.id ? (orden.asc ? 'ascending' : 'descending') : 'none'}` y `scope="col"` (WCAG 4.1.2).
  2. Las columnas numéricas con `alinear: 'derecha'` alinean `<td>` a la derecha mientras `<th>` y su `<button>` quedan alineados a la izquierda (`text-left`), dificultando la lectura vertical.
  3. `min-w-[20rem]` (320 px) en la tabla de **Turnos** (6 columnas) no dispara scroll horizontal en teléfonos de 360 px y aprieta las 6 columnas en ~53 px cada una, partiendo fechas y cifras en varias líneas.
- **Corrección exacta:** Añadir `scope="col"` y `aria-sort`, aplicar `justify-end text-right` cuando `c.alinear === 'derecha'` y calcular o permitir `min-w-[38rem]` en tablas de ≥ 5 columnas (como ya hacen las tablas de Productos con `min-w-[40rem]`).

#### N-M04 — `CampoTexto` (`nombreCosa`) bloquea `&`, `!`, `?`, `:` en Razón Social y Encabezado/Pie de ticket
- **Ubicación:**
  - `frontend/src/components/clientes/dialogo-cliente.tsx:236` (`Razón social`) — esquema `clientes.schema.ts:44` permite `&` y hasta 160 caracteres
  - `frontend/src/components/productos/dialogo-proveedor.tsx:115` (`Razón social`)
  - `frontend/src/components/ajustes/seccion-ticket.tsx:107-118` (`Encabezado` y `Pie`) — esquema `ticket.schema.ts:10-11` usa `textoOpcionalSchema(300)` (`textoLibreSchema`)
- **Problema:** Al usar `CampoTexto` sin `variante="textoLibre"`, se corta en 120 caracteres y se bloquean `&`, `!`, `¡`, `?`, `:` (impidiendo escribir razones sociales como `"S.R.L. & Cía."` o pies de ticket como `"¡Gracias por su visita! Tel: 7712-3456"`).
- **Corrección exacta:** Pasar `variante="textoLibre"` en `seccion-ticket.tsx:107, 113` y `dialogo-cliente.tsx:236` (o ampliar `CAMPOS.nombreCosa` para incluir `&` si corresponde al contrato).

#### N-M05 — `CampoPin` en «Nuevo usuario» se aprieta con su teclado de 12 botones dentro de una grilla de 2 columnas
- **Ubicación:** `frontend/src/components/ajustes/seccion-usuarios-roles.tsx:302-308`
- **Problema:** `Dialogo` (`amplio`, `36rem` = 576 px, interior 520 px) usa `sm:grid-cols-2` (~252 px por columna). `<CampoPin>` sin `mostrarTeclado={false}` renderiza el teclado numérico táctil (`repeat(3, minmax(72px, 1fr))` = 232 px) dentro de la columna izquierda y queda desalineado respecto a `CampoClave`, además de estar dentro de un `[role="dialog"]` donde el listener global de `CampoPin` (`campo-pin.tsx:65`) se desactiva automáticamente.
- **Corrección exacta:** Pasar `mostrarTeclado={false}` (o colocar `CampoPin` en `sm:col-span-2`) en `seccion-usuarios-roles.tsx:307`, y al hacer foco en las cajas permitir escritura directa desde el teclado físico.

#### N-M06 — Controles sin `disabled={enviando}` ni bloqueo de cierre en curso en diálogos de Productos y Ajustes
- **Ubicación:**
  - `frontend/src/components/productos/dialogo-producto.tsx:144, 155, 161-321`
  - `frontend/src/components/productos/dialogo-ajuste.tsx:67, 73, 79-98`
  - `frontend/src/components/productos/dialogo-categoria.tsx:84, 91-127`
  - `frontend/src/components/productos/dialogo-compra.tsx:94, 100, 111-193, 238, 244, 250-252`
  - `frontend/src/components/productos/dialogo-conteo.tsx:84, 90, 99-120`
  - `frontend/src/components/productos/dialogo-proveedor.tsx:97, 108, 114-164`
  - `frontend/src/components/ajustes/seccion-dispositivos.tsx:108, 111, 120-136`
  - `frontend/src/components/ajustes/seccion-mesas-zonas.tsx:233, 237, 246-304`
  - `frontend/src/components/ajustes/seccion-tarifas.tsx:221, 225, 234-329`
  - `frontend/src/components/ajustes/seccion-usuarios-roles.tsx:289, 293, 302-322, 329, 333, 342-372`
  - `frontend/src/components/ajustes/seccion-sucursal.tsx:107-156`, `seccion-ticket.tsx:89-129`
  - `frontend/src/components/salon/dialogo-abrir-mesa.tsx:159-172` (`Opcion` sin `disabled={enviando}`)
  - `frontend/src/components/layout/dialogo-registrar-equipo.tsx:68` (`Cancelar` sin `disabled={enviando}`)
- **Problema:** A diferencia de `DialogoCobrar`/`DialogoCierre`/`DialogoCliente`, estos diálogos no bloquean `onCerrar` cuando `enviando`/`enCurso.current` es `true`, no deshabilitan sus campos/selects durante el guardado y (en Productos) omiten `aria-busy={enviando}` en el botón de envío. Además, en `DialogoProducto:254, 292` y `DialogoProveedor:132` falta `items-end` en las filas dinámicas (desalineando el `<select>` respecto a `CampoEntero`/`CampoMonto` y el botón «Quitar»).
- **Corrección exacta:** Proteger `onCerrar={() => { if (!enCurso.current) onCerrar(); }}`, propagar `disabled={enviando}` a todos los controles y botón Cancelar, añadir `aria-busy={enviando}` al botón submit y `items-end` a las grillas de filas dinámicas.

#### N-M07 — Doble montaje simultáneo de secciones (móvil + escritorio) en `/ajustes`
- **Ubicación:** `frontend/src/views/pantalla-ajustes.tsx:140-165`
- **Problema:** Cuando el usuario abre una sección en viewport `< 1024 px` (`movilAbierta !== null`), el componente monta `seccionMovil.contenido` dentro de `lg:hidden` **al mismo tiempo** que `seccionEscritorio.contenido` dentro de `hidden lg:block`. Esto genera IDs de formulario duplicados en el DOM (`id="form-dispositivo"`, `id="form-mesa-nueva"`, `id="form-tarifa-nueva"`, `id="form-usuario-nuevo"`, `id="form-rol"`), rompiendo la asociación `form={ID}` de los botones submit si ambos coinciden, y duplica suscripciones React Query si difieren.
- **Corrección exacta:** Montar el contenido de la sección activa **una sola vez** en el árbol (compartiendo el estado `activa` y alternando solo la visibilidad del menú lateral / botón «Volver a secciones» según CSS o media query).

#### N-M08 — `CampoEntero` en Tarifas y Sucursal impide borrar el valor para escribir otro
- **Ubicación:**
  - `frontend/src/components/ajustes/seccion-tarifas.tsx:253-267` (`Number(v) || 15`, `Number(v) || 0`)
  - `frontend/src/components/ajustes/seccion-sucursal.tsx:115-120` (`Number(v) || 0`)
- **Problema:** Al guardar el estado como `number` y sustituir cadena vacía por `15` o `0` en `onCambio`, cuando el usuario borra `"15"` para escribir `"30"`, el campo vuelve inmediatamente a `"15"` (o `"0"` en cortesía/tolerancia/mínimo), interfiriendo con la escritura normal.
- **Corrección exacta:** Guardar el texto en edición como `string` en el estado del formulario y convertir a `number` al validar/enviar (igual que hacen `DialogoAbrirMesa`, `DialogoAjuste` y `DialogoProducto`).

#### N-M09 — Falta `noValidate` en formularios de Productos y Ajustes, y fechas de Bitácora sin selector de fecha
- **Ubicación:**
  - `frontend/src/components/productos/dialogo-compra.tsx:111, 125` (`required` nativo sin `noValidate` ni `errores.fecha`)
  - `frontend/src/components/productos/dialogo-{ajuste,categoria,conteo,producto,proveedor}.tsx` (sin `noValidate`)
  - `frontend/src/components/ajustes/seccion-bitacora.tsx:101-102` (`CampoTexto` para `Desde/Hasta (AAAA-MM-DD)`)
  - `frontend/src/views/pantalla-reportes.tsx:117-120` (sin validar `desde <= hasta`)
- **Problema:**
  1. `DialogoCompra:125` dispara el globo nativo de validación HTML (aspecto y texto inconsistente entre navegadores) y nunca muestra `errores.fecha`.
  2. `SeccionBitacora:101-102` pide al usuario teclear fechas a mano en formato `AAAA-MM-DD` con `CampoTexto` (`inputMode="text"`, `maxLength=120`) sin validación de formato, en contraste con `PanelReservas`, `DialogoReserva`, `DialogoCompra` y `PantallaReportes` que usan `<input type="date">`.
- **Corrección exacta:** Añadir `noValidate` a todos los `<form>` (mostrando errores Zod inline), mostrar `errores.fecha` en `DialogoCompra`, validar `desde <= hasta` en `PantallaReportes` y usar `<input type="date">` en `SeccionBitacora`.

#### N-M10 — `DialogoCierre` (paso 2) carece de botón «Cancelar» visible y `DialogoCobrarFiado` pierde la clave de idempotencia al fallar
- **Ubicación:**
  - `frontend/src/components/caja/dialogo-cierre.tsx:157-166`
  - `frontend/src/components/clientes/dialogo-cobrar-fiado.tsx:126-128`
- **Problema:**
  1. En el paso 2 de `DialogoCierre`, el pie solo ofrece «Contar de nuevo» y «Confirmar cierre», sin un botón «Cancelar»/«Cerrar» táctil para salir del modal en tablet si el cajero no puede cerrar (ej. cuando `!arqueo.puedeCerrar`).
  2. En `DialogoCobrarFiado:127`, el bloque `catch` ejecuta `claveRef.current = null` **incluso ante errores de red o 5xx** donde el servidor pudo haber aplicado el cobro, anulando la protección contra doble cobro al reintentar (a diferencia de `DialogoCobrar` y `DialogoMovimiento`, que preservan la clave ante fallos sin respuesta 4xx).
- **Corrección exacta:** Añadir botón «Cerrar»/«Cancelar» en el paso 2 de `DialogoCierre`, y en `DialogoCobrarFiado` limpiar `claveRef.current = null` únicamente si `err instanceof ErrorApiCliente && err.status < 500`.

#### N-M11 — Inconsistencia de `disabled:opacity-50` en botones toggle y falta de `aria-describedby` en `<select>`/`<input>` de Clientes/Reservas/Productos
- **Ubicación:**
  - Sin `disabled:opacity-50`: `dialogo-cobrar.tsx:229`, `dialogo-descuento.tsx:109`, `dialogo-traspaso.tsx:99`, `dialogo-movimiento.tsx:151`, `dialogo-cliente.tsx:152`, `dialogo-reserva.tsx:430`, `apertura-caja.tsx:80`, `campo-pin.tsx:143, 216`.
  - Sin `aria-describedby` hacia su error: `dialogo-cliente.tsx:193-215`, `dialogo-cobrar-fiado.tsx:189-209`, `dialogo-reserva.tsx:262-283, 332-395`, `dialogo-producto.tsx:179-187`, `dialogo-compra.tsx:114-121`.
  - Sin `aria-live="polite"` en cambio a devolver: `dialogo-cobrar-fiado.tsx:268`, `dialogo-reserva.tsx:507`, `seccion-tarifas.tsx:187`.
- **Corrección exacta:** Agregar `disabled:cursor-not-allowed disabled:opacity-50` a todos los botones de selección, enlazar `aria-describedby={`${id}-error`}` cuando exista error en `<select>`/`<input>` nativos y añadir `aria-live="polite"` a los totales/cambios dinámicos.

---

### Bajos

#### N-B01 — Clase CSS inexistente `titulo-sm` y texto técnico «backend» expuestos al usuario en Tarifas
- **Ubicación:** `frontend/src/components/ajustes/seccion-tarifas.tsx:167, 220`
- **Problema:** `className="titulo-sm mb-3"` no existe en `globals.css` (solo existen `titulo-xl`, `titulo-lg`, `titulo-md`), quedando el encabezado del simulador con fuente normal. Además, el mensaje del diálogo dice *«luego puedes afinar desde el backend si hace falta»*, jerga de desarrollo inapropiada para el cliente final.
- **Corrección exacta:** Cambiar `titulo-sm` por `titulo-md` y reescribir el mensaje a lenguaje de negocio (ej. *«Define la modalidad y el precio de la franja inicial.»*).

#### N-B02 — `SeccionSucursal` y `SeccionTicket` no usan `<form>` (Enter no guarda) y `SeccionSucursal` usa `<img>` crudo
- **Ubicación:** `frontend/src/components/ajustes/seccion-sucursal.tsx:107-172` (y `:126`), `frontend/src/components/ajustes/seccion-ticket.tsx:89-145`
- **Problema:** Ambos paneles usan `<div>` + `<Boton onClick={guardar}>`, de modo que presionar `Enter` dentro de los campos no envía los cambios. `SeccionSucursal:126` usa `<img>` sin optimización de `next/image`.
- **Corrección exacta:** Envolver los campos y el botón `type="submit"` en `<form noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>` y migrar `<img>` a `next/image` si el dominio/ruta está configurado.

#### N-B03 — `DialogoActivo` omite `flex-wrap` en el pie (diferente a `Dialogo`)
- **Ubicación:** `frontend/src/components/ui/dialogo.tsx:122` vs `:185`
- **Problema:** `Dialogo` ya incluyó `flex-wrap` para que dos botones largos no desborden en 360 px, pero `DialogoActivo` (`confirmar`/`avisar`) sigue con `flex items-center justify-end gap-3` sin `flex-wrap`.
- **Corrección exacta:** Añadir `flex-wrap` en `dialogo.tsx:122`.

#### N-B04 — `DialogoKardex` crea `new Intl.DateTimeFormat` en cada fila y `DialogoCompra` duplica `hoyLaPaz()`
- **Ubicación:** `frontend/src/components/productos/dialogo-kardex.tsx:57-61`, `frontend/src/components/productos/dialogo-compra.tsx:17-19`
- **Problema:** `DialogoKardex` instancia `Intl.DateTimeFormat` dentro de `.map()` (con `timeStyle: 'short'` sin garantizar `hourCycle: 'h23'`) en lugar de usar `formatoFechaHora` de `utils/fecha.ts`; `DialogoCompra` duplica `fechaHoyLocal()` de `utils/fecha.ts`.
- **Corrección exacta:** Reutilizar `formatoFechaHora(linea.fecha)` y `fechaHoyLocal()` desde `@/utils/fecha`.

#### N-B05 — Saltos de jerarquía de encabezados (`h2 → h4` en tickets, `h1 → h3` en Caja durante carga) y `TarjetaMesa` con textos muy ajustados a 288 px
- **Ubicación:**
  - `frontend/src/components/salon/ticket-cobro.tsx:131`, `frontend/src/components/caja/ticket-caja.tsx:124` (`<h4>` bajo `Dialog.Title` `<h2>`)
  - `frontend/src/components/caja/panel-cobros.tsx:274` (`<h3>` cuando no hay `<h2>` arriba durante carga/error)
  - `frontend/src/components/salon/tarjeta-mesa.tsx:140, 150` (`@max-[18rem]:sr-only`: entre 288 y 296 px, «Reanudar» + «Mover» + «EN VIVO» quedan a ~6 px de colisionar)
- **Corrección exacta:** Usar `<h3>` en `PapelTicket`/`TicketCaja`, subir el umbral de `TarjetaMesa` a `@max-[20rem]:sr-only` y envolver `PanelCobros` con un `<h2>` sr-only si no hay turno visible.

#### N-B06 — `maxLength` HTML desalineado del recorte silencioso en JS en `CampoTexto`
- **Ubicación:** `frontend/src/components/salon/linea-pago.tsx:78`, `dialogo-descuento.tsx:132`, `dialogo-motivo.tsx:74`, `dialogo-traspaso.tsx:115`, `frontend/src/components/caja/dialogo-cierre.tsx:268`, `dialogo-movimiento.tsx:175`, `frontend/src/components/caja/contador-denominaciones.tsx:37`
- **Problema:** `CampoTexto` y `CampoEntero` no aceptan prop `maxLength` opcional, por lo que el atributo HTML expone `120`/`300`/`9` mientras el `onCambio` recorta silenciosamente a `80`, `MAX_MOTIVO`, `MAX_COMENTARIO_CIERRE`, `MAX_CONCEPTO_CAJA` o `MAX_DIGITOS`.
- **Corrección exacta:** Permitir `maxLength?: number` en `CampoTexto` y `CampoEntero` (`Math.min(maxLength, campo.maxLength)`) para reflejar el límite real en el `<input>`.

---

## 3. Inventario exhaustivo de campos por pantalla

> **Verificación de reglas críticas:**
> - **¿Hay algún `<input type="number">` en todo `frontend/src/`?** **NO (0 ocurrencias).** ✔
> - **¿Hay `<input>` crudos que no usen `components/ui/campos/*`?** **SÍ (11 ocurrencias):**
>   1. `pantalla-productos.tsx:131` — buscador `<input>` texto crudo (**✘ debe usar `CampoTexto`**, ver **N-A06**).
>   2. `pantalla-cambiar-clave.tsx:110` — `<input type="text" hidden readOnly autoComplete="username">` (técnico para gestores de contraseñas; aceptable).
>   3. `dialogo-compra.tsx:125`, `panel-reservas.tsx:167`, `dialogo-reserva.tsx:332`, `pantalla-reportes.tsx:328` (×2) — `<input type="date">` nativos (no existe `CampoFecha` en `components/ui/campos/`).
>   4. `dialogo-reserva.tsx:355, 378` — `<input type="time">` nativos (no existe `CampoHora`).
>   5. `dialogo-producto.tsx:228`, `dialogo-reserva.tsx:454`, `seccion-ticket.tsx:24` — `<input type="checkbox">` nativos dentro de `<label className="min-h-[44px]">`.

### 3.1. `/ingreso` (`views/pantalla-ingreso.tsx`)

| Formulario | Campo | Componente | `type` | `inputMode` | `autoComplete` | `maxLength` | Filtro caracteres | Etiqueta visible | Error | Hallazgos |
| --- | --- | --- | --- | --- | --- | ---: | --- | :---: | :---: | --- |
| Correo (`:271`) | Correo | `CampoCorreo` | `email` | `email` | `username` | 160 | `[0-9A-Za-z@._+-]` | ✔ | Diálogo `avisar` | ⚠ Pegar concatena al final (`A-09`) |
| Correo (`:281`) | Contraseña | `CampoClave` | `password`/`text` | — | `current-password` | 128 | Libre (corte 128) | ✔ | Diálogo `avisar` | ✔ |
| PIN (`:349`) | PIN | `CampoPin` | `text` (`sr-only`) | `numeric` (`[0-9]*`) | `one-time-code` | 6 | `[0-9]` | ✔ (`<span>` + `aria-labelledby`) | Diálogo `avisar` | ⚠ `sr-only` enfocable sin foco visible (`A-10`) |

### 3.2. `/cambiar-clave` (`views/pantalla-cambiar-clave.tsx`)

| Formulario | Campo | Componente | `type` | `inputMode` | `autoComplete` | `maxLength` | Filtro caracteres | Etiqueta visible | Error | Hallazgos |
| --- | --- | --- | --- | --- | --- | ---: | --- | :---: | :---: | --- |
| Cambiar clave (`:110`) | Usuario oculto | `<input>` crudo (`hidden`) | `text` | — | `username` | — | `readOnly` | N/A (oculto) | N/A | ✔ Uso válido para gestor de claves |
| Cambiar clave (`:111`) | Contraseña actual | `CampoClave` | `password`/`text` | — | `current-password` | 128 | Libre (128) | ✔ | Inline ✔ | ✔ |
| Cambiar clave (`:118`) | Contraseña nueva | `CampoClave` | `password`/`text` | — | `new-password` | 128 | Libre (128) | ✔ | Inline (Zod) ✔ | ✔ |
| Cambiar clave (`:126`) | Repite la contraseña nueva | `CampoClave` | `password`/`text` | — | `new-password` | 128 | Libre (128) | ✔ | Inline ✔ | ✔ |

### 3.3. Barra superior — Registrar equipo (`components/layout/dialogo-registrar-equipo.tsx`)

| Formulario | Campo | Componente | `type` | `inputMode` | `autoComplete` | `maxLength` | Filtro caracteres | Etiqueta visible | Error | Hallazgos |
| --- | --- | --- | --- | --- | --- | ---: | --- | :---: | :---: | --- |
| Registrar equipo (`:78`) | Nombre del equipo | `CampoTexto` (`nombreCosa`) | `text` | `text` | `off` | 120 | `nombreCosa` | ✔ | Inline ✔ | ✔ (menor: Cancelar sin `disabled={enviando}`) |

### 3.4. `/salon` (`views/pantalla-salon.tsx` y `components/salon/*`)

| Formulario | Campo | Componente | `type` | `inputMode` | `autoComplete` | `maxLength` | Filtro caracteres | Etiqueta visible | Error | Hallazgos |
| --- | --- | --- | --- | --- | --- | ---: | --- | :---: | :---: | --- |
| Barra salón (`:330`) | Buscar | `<div>` decorativo | — | — | — | — | — | Falsa | — | **✘** No es interactivo (`A-08`) |
| `DialogoAbrirMesa` (`:129`) | Minutos | `CampoEntero` | `text` | `numeric` (`[0-9]*`) | — | 9 | `[0-9]` | ✔ | Inline ✔ | ✔ |
| `DialogoAbrirMesa` (`:145`) | Jugadores | `CampoEntero` | `text` | `numeric` (`[0-9]*`) | — | 9 | `[0-9]` | ✔ | Inline ✔ | ✔ |
| `DialogoConsumo` (`:103`) | Buscar producto | `CampoTexto` (`nombreCosa`) | `text` | `text` | `off` | 120 | `nombreCosa` | ✔ | N/A | ✔ |
| `DialogoConsumo` (`:298`) | Motivo de la anulación | `CampoTexto` (`textoLibre`) | `text` | `text` | `off` | 300 | `textoLibre` | ✔ | Inline ✔ | ⚠ Error `--ocupada` sobre `--ele` 3.93:1 (`N-A07`) |
| `BuscadorCliente` (`:44`) | Buscar cliente | `CampoTexto` (`nombreCosa`) | `text` | `text` | `off` | 120 | `nombreCosa` | ✔ | Alert ✔ | ✔ |
| `LineaPago` (`:59`) | Monto recibido / Monto con método | `CampoMonto` | `text` | `decimal` | — | 13 | `[0-9.,]` (2 dec.) | ✔ | Resumen `aria-live` ✔ | ✔ |
| `LineaPago` (`:75`) | Referencia del pago | `CampoTexto` (`nombreCosa`) | `text` | `text` | `off` | 120 (slice 80) | `nombreCosa` | ✔ | Resumen `aria-live` ✔ | ⚠ `maxLength` HTML 120 vs 80 (`N-B06`) |
| `DialogoDescuento` (`:117`) | Porcentaje (%) / Monto (Bs) | `CampoMonto` | `text` | `decimal` | — | 13 | `[0-9.,]` (2 dec.) | ✔ | Inline ✔ | ✔ |
| `DialogoDescuento` (`:127`) | Motivo del descuento | `CampoTexto` (`textoLibre`) | `text` | `text` | `off` | 300 (slice `MAX_MOTIVO`) | `textoLibre` | ✔ | Inline ✔ | ⚠ `maxLength` HTML vs slice (`N-B06`) |
| `DialogoMotivo` (`:69`) | Motivo | `CampoTexto` (`textoLibre`) | `text` | `text` | `off` | 300 (slice `MAX_MOTIVO`) | `textoLibre` | ✔ | Inline ✔ | ⚠ `maxLength` HTML vs slice (`N-B06`) |
| `DialogoTraspaso` (`:111`) | Motivo (opcional) | `CampoTexto` (`textoLibre`) | `text` | `text` | `off` | 300 (slice `MAX_MOTIVO`) | `textoLibre` | ✔ | N/A (opcional) | ⚠ `maxLength` HTML vs slice (`N-B06`) |

### 3.5. `/caja` (`views/pantalla-caja.tsx` y `components/caja/*`)

| Formulario | Campo | Componente | `type` | `inputMode` | `autoComplete` | `maxLength` | Filtro caracteres | Etiqueta visible | Error | Hallazgos |
| --- | --- | --- | --- | --- | --- | ---: | --- | :---: | :---: | --- |
| `ContadorDenominaciones` (`:34`) | Cantidad por billete/moneda (`d.etiqueta`) | `CampoEntero` | `text` | `numeric` (`[0-9]*`) | — | 9 (slice `MAX_DIGITOS`) | `[0-9]` | ✔ | N/A | ⚠ `maxLength` HTML 9 vs `MAX_DIGITOS` (`N-B06`) |
| `DialogoMovimiento` (`:129`) | Monto en Bs | `CampoMonto` | `text` | `decimal` | — | 13 | `[0-9.,]` (2 dec.) | ✔ | Inline ✔ | ✔ |
| `DialogoMovimiento` (`:171`) | Concepto | `CampoTexto` (`textoLibre`) | `text` | `text` | `off` | 300 (slice `MAX_CONCEPTO_CAJA`) | `textoLibre` | ✔ | Inline ✔ | ⚠ `maxLength` HTML vs slice (`N-B06`) |
| `DialogoCierre` (`:250`) | Fondo para el siguiente turno | `CampoMonto` | `text` | `decimal` | — | 13 | `[0-9.,]` (2 dec.) | ✔ | Inline ✔ | ✔ |
| `DialogoCierre` (`:264`) | Comentario (opcional) | `CampoTexto` (`textoLibre`) | `text` | `text` | `off` | 300 (slice `MAX_COMENTARIO_CIERRE`) | `textoLibre` | ✔ | N/A | ⚠ `maxLength` HTML vs slice (`N-B06`) |
| `PanelCobros` → `DialogoMotivo` | Motivo rechazo pago | `CampoTexto` (`textoLibre`) | `text` | `text` | `off` | 300 (slice `MAX_MOTIVO`) | `textoLibre` | ✔ | Inline ✔ | ✔ |

### 3.6. `/productos` (`views/pantalla-productos.tsx` y `components/productos/*`)

| Formulario | Campo | Componente | `type` | `inputMode` | `autoComplete` | `maxLength` | Filtro caracteres | Etiqueta visible | Error | Hallazgos |
| --- | --- | --- | --- | --- | --- | ---: | --- | :---: | :---: | --- |
| Filtros (`:131`) | Buscar | **`<input>` crudo** | `text` (def.) | — | — | — | Ninguno | ✔ (`<label>`) | N/A | **✘** `<input>` crudo sin `CampoTexto` (`N-A06`) |
| Filtros (`:141`) | Categoría | `<select>` | — | — | — | — | Opciones | ✔ (`<label>`) | N/A | ✔ |
| `DialogoProducto` (`:162`) | Código | `CampoCodigo` | `text` | `text` | — | 30 | `[0-9A-Za-z-]` (MAYÚS) | ✔ | Inline (Zod) ✔ | ⚠ Sin `disabled={enviando}` (`N-M06`), `B-06` |
| `DialogoProducto` (`:163`) | Nombre | `CampoTexto` (`nombreCosa`) | `text` | `text` | — | 120 | `nombreCosa` | ✔ | Inline (Zod) ✔ | ⚠ Sin `disabled={enviando}` |
| `DialogoProducto` (`:164`) | Descripción | `CampoTexto` (`textoLibre`) | `text` | `text` | — | 300 | `textoLibre` | ✔ | Inline (Zod) ✔ | ⚠ Sin `disabled={enviando}` |
| `DialogoProducto` (`:171`) | Código de barras | `CampoCodigo` | `text` | `text` | — | 30 | `[0-9A-Za-z-]` | ✔ | Inline (Zod) ✔ | ⚠ Sin `disabled={enviando}` |
| `DialogoProducto` (`:179,191,201,240`) | Categoría / Unidad / Tipo / Estado | `<select>` | — | — | — | — | Opciones | ✔ | Inline (cat.) ⚠ sin `aria-describedby` | ⚠ Sin `disabled={enviando}` |
| `DialogoProducto` (`:213,219`) | Precio de venta / Costo | `CampoMonto` | `text` | `decimal` | — | 13 | `[0-9.,]` (2 dec.) | ✔ | Inline (Zod) ✔ | ⚠ Sin `disabled={enviando}` |
| `DialogoProducto` (`:221`) | Stock mínimo | `CampoEntero` | `text` | `numeric` (`[0-9]*`) | — | 9 | `[0-9]` | ✔ | Inline (Zod) ✔ | ⚠ Sin `disabled={enviando}` |
| `DialogoProducto` (`:228`) | Controla stock | `<input type="checkbox">` | `checkbox` | — | — | — | Booleano | ✔ (`min-h-[44px]`) | N/A | ✔ |
| `DialogoProducto` (`:255,270`) | Componente (`<select>`) / Cantidad | `<select>` / `CampoEntero` | `text` | `numeric` | — | 9 | `[0-9]` | `aria-label` / ✔ | Grupo (`errores.componentes`) | ⚠ Desalineado (`N-M06`) |
| `DialogoProducto` (`:293,298`) | Presentación / Unidades | `CampoTexto` / `CampoEntero` | `text` | `text` / `numeric` | — | 120 / 9 | `nombreCosa` / `[0-9]` | ✔ | Grupo (`errores.presentaciones`) | ⚠ Desalineado (`N-M06`) |
| `DialogoCategoria` (`:92,93`) | Nombre / Orden | `CampoTexto` / `CampoEntero` | `text` | `text` / `numeric` | — | 120 / 9 | `nombreCosa` / `[0-9]` | ✔ | Inline (Zod) ✔ | ⚠ Sin `disabled={enviando}`, sin `noValidate` |
| `DialogoAjuste` (`:82,90,91`) | Motivo (`<select>`) / Cantidad / Detalle | `<select>` / `CampoEntero` / `CampoTexto` (`textoLibre`) | `text` | `numeric` / `text` | — | 9 / 300 | `[0-9]` / `textoLibre` | ✔ | Inline (Zod) ✔ | ⚠ Sin `disabled={enviando}`, sin `noValidate` |
| `DialogoConteo` (`:100,101,112`) | Buscar / Observación / Contado (×N) | `CampoTexto` / `CampoTexto` (`textoLibre`) / `CampoEntero` | `text` | `text` / `numeric` | — | 120 / 300 / 9 | `nombreCosa` / `textoLibre` / `[0-9]` | ✔ | Error general | ⚠ Sin `disabled={enviando}`, sin `noValidate` |
| `DialogoCompra` (`:114,130`) | Proveedor / Condición | `<select>` | — | — | — | — | Opciones | ✔ | Inline (prov.) | ⚠ Sin `disabled`, sin `aria-describedby` |
| `DialogoCompra` (`:125`) | Fecha | `<input>` crudo (`date`) | `date` | — | — | — | Fecha | ✔ | **✘** Solo `required` nativo | ⚠ Falta `noValidate` y `errores.fecha` (`N-M09`) |
| `DialogoCompra` (`:127,139`) | N.º de documento / Descuento | `CampoCodigo` / `CampoMonto` | `text` | `text` / `decimal` | — | 30 / 13 | `codigo` / `monto` | ✔ | Inline (Zod) ✔ | ⚠ Sin `disabled={enviando}` |
| `DialogoCompra` (`:146,160,175,176`) | Producto / Presentación / Cantidad / Costo | `<select>` / `CampoEntero` / `CampoMonto` | `text` | `numeric` / `decimal` | — | 9 / 13 | `[0-9]` / `monto` | `aria-label` / ✔ | Grupo (`errores.items`) | ⚠ Sin `disabled={enviando}` |
| `DialogoAnularCompra` (`:251`) | Motivo | `CampoTexto` (`textoLibre`) | `text` | `text` | — | 300 | `textoLibre` | ✔ | Inline (Zod) ✔ | ⚠ Sin `disabled={enviando}`, sin `noValidate` |
| `DialogoProveedor` (`:115`) | Razón social | `CampoTexto` (`nombreCosa`) | `text` | `text` | — | 120 | `nombreCosa` | ✔ | Inline (Zod) ✔ | ⚠ Bloquea `&`, max 120 vs 160 (`N-M04`) |
| `DialogoProveedor` (`:116`) | NIT | `CampoDocumento` | `text` | `numeric` | — | 15 | `[0-9]` | ✔ | Inline (Zod) ✔ | ⚠ Sin `disabled={enviando}` |
| `DialogoProveedor` (`:117`) | Contacto | `CampoTexto` (`nombreCosa`) | `text` | `text` | — | 120 | `nombreCosa` | ✔ | Inline (Zod) ✔ | ⚠ Persona: conviene `CampoNombre` |
| `DialogoProveedor` (`:118`) | Teléfono | `CampoTelefono` | `tel` | `tel` | `tel` | 8 | `[0-9]` (quita `591`) | ✔ | Inline (Zod) ✔ | ⚠ Sin `disabled={enviando}` |
| `DialogoProveedor` (`:119`) | Correo | `CampoCorreo` | `email` | `email` | **`username` ✘** | 160 | `correo` | ✔ | Inline (Zod) ✔ | **✘** `autoComplete="username"` (`N-A02`) + `A-09` |
| `DialogoProveedor` (`:120,127`) | Dirección / Días de crédito | `CampoTexto` (`textoLibre`) / `CampoEntero` | `text` | `text` / `numeric` | — | 300 / 9 | `textoLibre` / `[0-9]` | ✔ | Inline (Zod) ✔ | ⚠ Sin `disabled={enviando}` |
| `DialogoProveedor` (`:133,150`) | Producto (`<select>`) / Costo | `<select>` / `CampoMonto` | `text` | `decimal` | — | 13 | `monto` | `aria-label` / ✔ | Grupo (`errores.productos`) | ⚠ Desalineado (`N-M06`) |

### 3.7. `/clientes` (`views/pantalla-clientes.tsx` y `components/clientes/*`)

| Formulario | Campo | Componente | `type` | `inputMode` | `autoComplete` | `maxLength` | Filtro caracteres | Etiqueta visible | Error | Hallazgos |
| --- | --- | --- | --- | --- | --- | ---: | --- | :---: | :---: | --- |
| `PanelClientes` (`:86`) | Buscar por nombre, teléfono o CI/NIT | `CampoTexto` (`nombreCosa`) | `text` | `text` | `off` | 120 | `nombreCosa` | ✔ | N/A | ✔ |
| `DialogoCliente` (`:163`) | Nombre o grupo | `CampoTexto` (`nombreCosa`) | `text` | `text` | — | 120 | `nombreCosa` | ✔ | Inline (Zod) ✔ | ✔ |
| `DialogoCliente` (`:172`) | Teléfono (8 dígitos) | `CampoTelefono` | `tel` | `tel` | `tel` | 8 | `[0-9]` | ✔ | Inline (Zod) ✔ | ✔ |
| `DialogoCliente` (`:179`) | Correo (opcional) | `CampoCorreo` | `email` | `email` | **`username` ✘** | 160 | `correo` | ✔ | Inline (Zod) ✔ | **✘** `autoComplete="username"` (`N-A02`) + `A-09` |
| `DialogoCliente` (`:193`) | Tipo doc. | `<select>` | — | — | — | — | Opciones | ✔ (abrev.) | Inline ✔ (sin `aria-describedby`) | ⚠ Abreviatura `"Tipo doc."` |
| `DialogoCliente` (`:219`) | CI / NIT + Compl. | `CampoDocumento` | `text` | `numeric` / `text` | — | 15 / 5 | `[0-9]` / `[0-9A-Za-z]` | ✔ (abrev. `"Compl."`) | Inline (Zod) ✔ | **✘** Bloquea letras en Pasaporte/CEX (`N-A09`), `M-11` |
| `DialogoCliente` (`:236`) | Razón social (opcional) | `CampoTexto` (`nombreCosa`) | `text` | `text` | — | 120 | `nombreCosa` | ✔ | Inline (Zod) ✔ | ⚠ Bloquea `&`, max 120 vs 160 (`N-M04`) |
| `DialogoCliente` (`:243,252`) | Límite de crédito (Bs) / Notas | `CampoMonto` / `CampoTexto` (`textoLibre`) | `text` | `decimal` / `text` | — | 13 / 300 | `monto` / `textoLibre` | ✔ | Inline (Zod) ✔ | ✔ (notas schema admite 500 vs 300) |
| `DialogoCobrarFiado` (`:169,189`) | Aplicar a / Método de pago | `<select>` | — | — | — | — | Opciones | ✔ | Inline (método, sin `aria-describedby`) | ✔ |
| `DialogoCobrarFiado` (`:213,257,276`) | Monto a abonar / Efectivo recibido / Referencia | `CampoMonto` / `CampoMonto` / `CampoTexto` (`textoLibre`) | `text` | `decimal` / `text` | — | 13 / 300 | `monto` / `textoLibre` | ✔ | Inline ✔ | ⚠ Pierde clave idempotencia en `catch` (`N-M10`) |
| `PanelReservas` (`:167,186`) | Fecha de agenda / Filtrar por mesa | `<input type="date">` / `<select>` | `date` / — | — | — | — | Fecha / Opciones | ✔ / `aria-label` | N/A | ✔ |
| `DialogoReserva` (`:262,291`) | Mesa / Cliente registrado | `<select>` | — | — | — | — | Opciones | ✔ | Inline (mesa, sin `aria-describedby`) | ✔ |
| `DialogoReserva` (`:311`) | Nombre de contacto | `CampoTexto` (`nombreCosa`) | `text` | `text` | — | 120 | `nombreCosa` | ✔ | Inline (Zod) ✔ | ⚠ Persona: conviene `CampoNombre` |
| `DialogoReserva` (`:318`) | Teléfono (8 dígitos) | `CampoTelefono` | `tel` | `tel` | `tel` | 8 | `[0-9]` | ✔ | Inline (Zod) ✔ | ✔ |
| `DialogoReserva` (`:332,355,378`) | Fecha / Hora inicio / Hora fin | `<input>` crudos (`date`, `time`) | `date` / `time` | — | — | — | Fecha / Hora | ✔ | Inline ✔ (sin `aria-describedby`) | ⚠ Falta `aria-describedby` (`N-M11`) |
| `DialogoReserva` (`:405,442`) | Personas / Notas | `CampoEntero` / `CampoTexto` (`textoLibre`) | `text` | `numeric` / `text` | — | 9 / 300 | `[0-9]` / `textoLibre` | ✔ | Inline (Zod) ✔ | ✔ |
| `DialogoReserva` (`:454`) | Registrar seña ahora | `<input type="checkbox">` | `checkbox` | — | — | — | Booleano | ✔ (`min-h-[44px]`) | N/A | ✔ |
| `DialogoReserva` (`:467,481,499,515`) | Monto seña / Método / Efectivo recibido / Referencia | `CampoMonto` / `<select>` / `CampoMonto` / `CampoTexto` (`textoLibre`) | `text` | `decimal` / `text` | — | 13 / 300 | `monto` / `textoLibre` | ✔ | Inline ✔ | ⚠ Errores sobre `--ele` 3.93:1 en oscuro (`N-A07`) |

### 3.8. `/reportes` (`views/pantalla-reportes.tsx`)

| Formulario | Campo | Componente | `type` | `inputMode` | `autoComplete` | `maxLength` | Filtro caracteres | Etiqueta visible | Error | Hallazgos |
| --- | --- | --- | --- | --- | --- | ---: | --- | :---: | :---: | --- |
| Controles (`:118,119`) | Desde / Hasta | `<input>` crudo (`date`) | `date` | — | — | — | Fecha | ✔ (`<label>`) | Ninguno | **✘** `bg-[var(--fondo)]` inexistente (`N-C01`), `border-[var(--lin)]` < 2:1 (`N-A08`), sin validar `desde <= hasta` |
| Controles (`:130`) | Sucursal | `<select>` | — | — | — | — | Opciones | ✔ (`<label>`) | N/A | **✘** `bg-[var(--fondo)]` inexistente (`N-C01`), `border-[var(--lin)]` (`N-A08`) |

### 3.9. `/ajustes` (`components/ajustes/*`)

| Sección | Campo | Componente | `type` | `inputMode` | `autoComplete` | `maxLength` | Filtro caracteres | Etiqueta visible | Error | Hallazgos |
| --- | --- | --- | --- | --- | --- | ---: | --- | :---: | :---: | --- |
| `SeccionSucursal` (`:108`) | Código | `CampoCodigo` | `text` | `text` | — | 30 | `[0-9A-Za-z-]` | ✔ | Inline (Zod) ✔ | ⚠ Schema máx. 20; sin `<form>` (`N-B02`) |
| `SeccionSucursal` (`:109`) | Nombre | **`CampoNombre` ✘** | `text` | `text` | — | 80 | Solo letras | ✔ | Inline (Zod) ✔ | **✘ Crítico:** bloquea dígitos (`N-C03`) |
| `SeccionSucursal` (`:110-112`) | Dirección / Ciudad / Municipio | `CampoTexto` (`nombreCosa`) | `text` | `text` | — | 120 | `nombreCosa` | ✔ | Inline (Zod) ✔ | ⚠ Dirección en schema admite `textoLibre` 200 |
| `SeccionSucursal` (`:113`) | Teléfono | `CampoTelefono` | `tel` | `tel` | `tel` | 8 | `[0-9]` | ✔ | Inline (Zod) ✔ | ✔ (schema admite fijos con espacios/guiones) |
| `SeccionSucursal` (`:114`) | Tolerancia de arqueo (Bs) | `CampoMonto` | `text` | `decimal` | — | 13 | `[0-9.,]` | ✔ | Inline (Zod) ✔ | ✔ |
| `SeccionSucursal` (`:115`) | Minutos de cortesía | `CampoEntero` | `text` | `numeric` | — | 9 | `[0-9]` | ✔ | Inline (Zod) ✔ | ⚠ Resetea a `0` al borrar (`N-M08`) |
| `SeccionSucursal` (`:121`) | Corte de jornada (HH:mm) | **`CampoTexto` (`nombreCosa`) ✘** | `text` | `text` | — | 120 | **Sin `:`** | ✔ | Inline (Zod) ✔ | **✘ Crítico:** bloquea `:` (`N-C02`) |
| `SeccionMesasZonas` (`:188`) | Nueva zona | **`CampoNombre` ✘** | `text` | `text` | — | 80 | Solo letras | ✔ | **✘ Ninguno** | **✘ Crítico:** bloquea dígitos (`N-C03`), fallo silencioso (`N-A05`) |
| `SeccionMesasZonas` (`:247`) | Código mesa | `CampoCodigo` | `text` | `text` | — | 30 | `[0-9A-Za-z-]` | ✔ | **✘ Ninguno** | ⚠ Fallo silencioso (`N-A05`), schema máx. 10 |
| `SeccionMesasZonas` (`:248`) | Nombre mesa | **`CampoNombre` ✘** | `text` | `text` | — | 80 | Solo letras | ✔ | **✘ Ninguno** | **✘ Crítico:** bloquea dígitos (`N-C03`), fallo silencioso (`N-A05`) |
| `SeccionMesasZonas` (`:251,265,280`) | Tipo de mesa / Zona / Tarifa | `<select>` | — | — | — | — | Opciones | ✔ | **✘ Ninguno** | ⚠ Sin `disabled={enviandoMesa}` |
| `SeccionMesasZonas` (`:293`) | Capacidad | `CampoEntero` | `text` | `numeric` | — | 9 | `[0-9]` | ✔ | **✘ Ninguno** | ⚠ Sin `disabled={enviandoMesa}` |
| `SeccionMesasZonas` (`:303`) | Color insignia (`#RRGGBB`) | `CampoTexto` (`nombreCosa`) | `text` | `text` | — | 120 | `nombreCosa` | ✔ | **✘ Ninguno** | ⚠ Sin validación hex ni preview |
| `SeccionTarifas` (`:171,184`) | Simulador: Tarifa / Minutos jugados | `<select>` / `CampoEntero` | `text` | `numeric` | — | 9 | `[0-9]` | ✔ | N/A | ✔ |
| `SeccionTarifas` (`:235,287`) | Nombre tarifa / Nombre franja | **`CampoNombre` ✘** | `text` | `text` | — | 80 | Solo letras | ✔ | **✘ Ninguno** | **✘ Crítico:** bloquea dígitos (`N-C03`), sin validación Zod (`N-A05`) |
| `SeccionTarifas` (`:238`) | Modalidad | `<select>` | — | — | — | — | Opciones | ✔ | Ninguno | ⚠ Sin `disabled={enviando}` |
| `SeccionTarifas` (`:253,258,263,272`) | Min. bloque / Tolerancia / Mínimo / Min. paquete | `CampoEntero` | `text` | `numeric` | — | 9 | `[0-9]` | ✔ | **✘ Ninguno** | ⚠ Resetea a `15`/`0` al borrar (`N-M08`), sin `mensajeError` |
| `SeccionTarifas` (`:268,271,297`) | Redondeo / Precio paquete / Precio hora | `CampoMonto` | `text` | `decimal` | — | 13 | `[0-9.,]` | ✔ | **✘ Ninguno** | ⚠ Sin `mensajeError` ni `disabled={enviando}` |
| `SeccionTarifas` (`:307,317`) | Desde (HH:mm) / Hasta (HH:mm) | **`CampoTexto` (`nombreCosa`) ✘** | `text` | `text` | — | 120 | **Sin `:`** | ✔ | **✘ Ninguno** | **✘ Crítico:** bloquea `:` (`N-C02`) |
| `SeccionUsuariosRoles` (`:218`) | Rol por usuario (lista) | `<select>` | — | — | — | — | Opciones | ✔ | Diálogo `avisar` | ✔ |
| `SeccionUsuariosRoles` (`:303,304`) | Nombres / Apellidos | `CampoNombre` | `text` | `text` | — | 80 | `nombrePersona` | ✔ | **✘ Ninguno** | ⚠ Sin `mensajeError` (`N-A05`), sin `disabled` |
| `SeccionUsuariosRoles` (`:305`) | Correo (opcional) | `CampoCorreo` | `email` | `email` | **`username` ✘** | 160 | `correo` | ✔ | **✘ Ninguno** | **✘** `autoComplete="username"` (`N-A02`) + `A-09` |
| `SeccionUsuariosRoles` (`:306`) | Contraseña temporal | `CampoClave` | `password`/`text` | — | **`current-password` ✘** | 128 | Libre (128) | ✔ | **✘ Ninguno** | **✘** Falta `autoComplete="new-password"` (`N-A02`) |
| `SeccionUsuariosRoles` (`:307`) | PIN (opcional) | `CampoPin` | `text` (`sr-only`) | `numeric` | `one-time-code` | 6 | `[0-9]` | ✔ | **✘ Ninguno** | ⚠ Teclado completo en media columna (`N-M05`), `A-10` |
| `SeccionUsuariosRoles` (`:310`) | Rol en esta sucursal | `<select>` | — | — | — | — | Opciones | ✔ | **✘ Ninguno** | ⚠ Sin `disabled={enviando}` |
| `SeccionUsuariosRoles` (`:343`) | Nombre de rol | **`CampoNombre` ✘** | `text` | `text` | — | 80 | Solo letras | ✔ | **✘ Ninguno** | **✘ Crítico:** bloquea dígitos (`N-C03`), `N-A05` |
| `SeccionDispositivos` (`:121`) | Nombre dispositivo | **`CampoNombre` ✘** | `text` | `text` | — | 80 | Solo letras | ✔ | **✘ Ninguno** | **✘ Crítico:** bloquea dígitos (`N-C03`), fallo silencioso (`N-A05`) |
| `SeccionDispositivos` (`:124`) | Tipo dispositivo | `<select>` | — | — | — | — | Opciones | ✔ | N/A | ⚠ Sin `disabled={enviando}` |
| `SeccionTicket` (`:92`) | Ancho de papel | `<select>` | — | — | — | — | Opciones | ✔ | N/A | ⚠ Sin `<form>` (`N-B02`) |
| `SeccionTicket` (`:101`) | Nombre del negocio | **`CampoNombre` ✘** | `text` | `text` | — | 80 | Solo letras | ✔ | Inline (Zod) ✔ | **✘ Crítico:** bloquea dígitos y `&` (`N-C03`) |
| `SeccionTicket` (`:107,113`) | Encabezado / Pie | `CampoTexto` (`nombreCosa`) | `text` | `text` | — | 120 | `nombreCosa` | ✔ | Inline (Zod) ✔ | ⚠ Debe ser `textoLibre` 300 (`N-M04`) |
| `SeccionTicket` (`:119`) | Nombre de impresora | `CampoTexto` (`nombreCosa`) | `text` | `text` | — | 120 | `nombreCosa` | ✔ | Inline (Zod) ✔ | ✔ |
| `SeccionTicket` (`:126-128`) | 3 casillas impresión/gaveta | `<input type="checkbox">` | `checkbox` | — | — | — | Booleano | ✔ (`min-h-[44px]`) | N/A | ✔ |
| `SeccionBitacora` (`:58,73,88`) | Usuario / Acción / Entidad | `<select>` | — | — | — | — | Opciones | ✔ | N/A | ✔ |
| `SeccionBitacora` (`:101,102`) | Desde / Hasta (AAAA-MM-DD) | `CampoTexto` (`nombreCosa`) | `text` | `text` | — | 120 | `nombreCosa` | ✔ | Ninguno | ⚠ Debería ser `<input type="date">` (`N-M09`) |

---

## 4. Auditoría de diálogos, mensajes y confirmaciones

| Criterio | Estado | Evidencia / Hallazgos |
| --- | :---: | --- |
| Todos los mensajes centrados (`avisar`/`confirmar`/Radix Dialog), **cero toasts laterales** | **✔** | Cero librerías de toast y cero notificaciones flotantes laterales en todo `frontend/src/`. Todo aviso usa `avisar()`, `confirmar()` o `<Dialogo>`. |
| Foco inicial seguro | **✔** | En `DialogoActivo` (`dialogo.tsx:112-116`), `confirmar()` llama `e.preventDefault()` y enfoca el botón **Cancelar** (evitando confirmar por Enter accidental). En `Dialogo`, Radix enfoca el primer control enfocable del formulario. |
| Cierre con `Escape` y foco de retorno | **✔ / ⚠** | Radix maneja `Escape` y restauración automática del foco al disparador. En `PantallaSalon` (`pantalla-salon.tsx:103-109`) y `MenuUsuario` (`menu-usuario.tsx:103`) se gestiona `alDevolverFoco` explícitamente cuando el disparador desaparece. **⚠** En `DialogoCierre` paso 2 falta botón «Cancelar» táctil (`N-M10`) y en diálogos de Productos/Ajustes `Escape` cierra incluso durante `enviando` (`N-M06`). |
| Scroll en pantallas bajas y zoom 200 % | **✔ / ⚠** | `CLASES_CAJA` (`dialogo.tsx:30`) aplica `max-h-[calc(100dvh-2rem)] overflow-x-hidden overflow-y-auto overscroll-contain`. **⚠** `DialogoActivo:122` omite `flex-wrap` en el footer (`N-B03`). |
| Confirmación antes de acciones irreversibles | **⚠** | **Cumplen ✔:** Cobrar (`DialogoCobrar` con desglose y «Confirmar cobro»), Anular cuenta (`DialogoMotivo`), Anular ítem (motivo + «Anular ítem»), Abrir/Cerrar caja (`confirmar()` doble paso), Movimientos de caja (`confirmar()`), Confirmar/Rechazar QR (`confirmar()` / `DialogoMotivo`), Ajustar stock / Conteo / Compra (`confirmar()`), Anular compra (`DialogoAnularCompra`), Eliminar producto/categoría/proveedor/cliente/rol (`confirmar()`), Cancelar / No asistió en reserva (`confirmar()`), Revocar dispositivo (`confirmar()`), Desactivar zona/tarifa (`confirmar()`). **Falta ✘:** Desactivar usuario y Forzar cambio de clave en `seccion-usuarios-roles.tsx:94-112` (**N-A04**). |

---

## 5. Accesibilidad WCAG 2.2 AA y tabla de contraste recalculada (`tokens.css`)

### Contraste recalculado sobre `frontend/src/styles/tokens.css`

| Tema | Primer plano | Fondo | Uso real en el código | Ratio | Mínimo AA | Estado |
| --- | --- | --- | --- | ---: | --- | :---: |
| Oscuro | `--txt` `#f5f5f7` | `--bg` `#000000` / `--sup` `#1c1c1e` / `--ele` `#2c2c2e` | Texto general, tarjetas, controles activos | **19.29 / 15.63 / 12.80:1** | ≥ 4.5:1 | **✔** |
| Oscuro | `--sec` `#98989f` | `--bg` / `--sup` / `--ele` | Etiquetas, subtítulos, botón `fantasma` en footer de diálogo | **7.33 / 5.94 / 4.86:1** | ≥ 4.5:1 | **✔** |
| Oscuro | `--neon` / `--excedida` `#ff6b00` | `--bg` / `--sup` / `--ele` | Por cobrar, botón `acento`, chip `+MIN`/`Debe` | **7.36 / 5.96 / 4.88:1** | ≥ 4.5:1 | **✔** |
| Oscuro | `--libre` `#00e35a` | `--sup` / `--ele` | Chip `LIBRE` / `Al día`, `Cuadra` en arqueo | **9.83 / 8.05:1** | ≥ 4.5:1 | **✔** |
| Oscuro | `--ocupada` `#ff3b30` | `--bg` / `--sup` | Chip `OCUPADA`, errores en `--bg`/`--sup`, `Faltante` | **5.92 / 4.80:1** | ≥ 4.5:1 | **✔** |
| Oscuro | `--ocupada` `#ff3b30` | **`--ele` `#2c2c2e`** | **Errores en `DialogoConsumo:297` y seña de `DialogoReserva:452`** | **3.93:1** | ≥ 4.5:1 | **✘ (N-A07)** |
| Oscuro | `--pausada` `#0a84ff` | `--sup` `#1c1c1e` | Chip `PAUSADA`, pie pausada, `Sobrante` en arqueo | **4.66:1** | ≥ 4.5:1 | **✔** |
| Oscuro | `--reservada` `#b56bff` | `--sup` `#1c1c1e` | Chip `RESERVADA` / `CONFIRMADA` | **5.28:1** | ≥ 4.5:1 | **✔** |
| Oscuro | `--pano` `#2b82ff` | `--bg` / `--sup` / `--ele` | Anillo `:focus-visible`, borde PIN | **5.74 / 4.65 / 3.81:1** | ≥ 3.0:1 (UI) | **✔** |
| Oscuro | `--linf` `#68686d` | `--bg` / `--sup` | Bordes de campos y botones secundarios | **3.79 / 3.07:1** | ≥ 3.0:1 (UI) | **✔** |
| Oscuro | `--linf` `#68686d` | **`--ele` `#2c2c2e`** | Bordes de controles dentro de bloques `--ele` (Simulador, Seña) | **2.51:1** | ≥ 3.0:1 (UI) | **✘ (N-A08)** |
| Oscuro | `--lin` `#3a3a3c` | **`--bg` `#000000`** | Bordes de `<select>` y `<input type="date">` en `/reportes` | **1.85:1** | ≥ 3.0:1 (UI) | **✘ (N-A08)** |
| Claro | `--txt` `#111111` | `--sup` `#ffffff` / `--bg` `#f2f2f0` / `--ele` `#e9e9e6` | Texto general, tarjetas, controles activos | **18.88 / 16.84 / 15.52:1** | ≥ 4.5:1 | **✔** |
| Claro | `--sec` `#5c5c60` | `--sup` / `--bg` / `--ele` | Etiquetas, subtítulos, botón `fantasma` | **6.66 / 5.94 / 5.47:1** | ≥ 4.5:1 | **✔** |
| Claro | `--neon` / `--excedida` `#a84200` | `--sup` / `--bg` / `--ele` | Por cobrar, botón `acento`, chip `+MIN`/`Debe` | **6.10 / 5.44 / 5.01:1** | ≥ 4.5:1 | **✔** |
| Claro | `--libre` `#007a33` | `--sup` / `--ele` | Chip `LIBRE` / `Al día`, `Cuadra` | **5.48 / 4.51:1** | ≥ 4.5:1 | **✔** |
| Claro | `--ocupada` `#c41410` | `--sup` / `--ele` | Chip `OCUPADA`, errores, `Faltante` | **6.08 / 5.00:1** | ≥ 4.5:1 | **✔** |
| Claro | `--pausada` `#0066cc` | `--sup` `#ffffff` | Chip `PAUSADA`, `Sobrante` | **5.57:1** | ≥ 4.5:1 | **✔** |
| Claro | `--reservada` `#7a2ecc` | `--sup` `#ffffff` | Chip `RESERVADA` / `CONFIRMADA` | **6.80:1** | ≥ 4.5:1 | **✔** |
| Claro | `--pano` `#0066ff` | `--sup` / `--bg` / `--ele` | Anillo `:focus-visible` | **4.83 / 4.31 / 3.97:1** | ≥ 3.0:1 (UI) | **✔** |
| Claro | `--linf` `#8c8c87` | `--sup` / `--bg` | Bordes de campos y botones secundarios | **3.38 / 3.01:1** | ≥ 3.0:1 (UI) | **✔** |
| Claro | `--linf` `#8c8c87` | **`--ele` `#e9e9e6`** | Bordes de controles dentro de bloques `--ele` | **2.78:1** | ≥ 3.0:1 (UI) | **✘ (N-A08)** |
| Claro | `--lin` `#d4d4d0` | **`--bg` `#f2f2f0`** | Bordes de `<select>` y `<input type="date">` en `/reportes` | **1.33:1** | ≥ 3.0:1 (UI) | **✘ (N-A08)** |
| Ambos | `--sobre-foto` `#f5f5f7` | `rgba(0,0,0,0.7)` (peor caso foto blanca) | Badge `EN VIVO` y «Operación en vivo» | **≥ 7.78:1** | ≥ 4.5:1 | **✔** |

### Resumen de criterios WCAG 2.2 AA adicionales

- **Objetivos táctiles ≥ 44 px (WCAG 2.5.8 y `AGENTS.md` #8):** **✔ Cumplido en `src/`** en todos los botones, enlaces, campos, selects y checkboxes (envueltos en `<label className="min-h-[44px]">`). Pendiente recompilar `.next` (`C-05`).
- **Tablas con `<th>`:** **✔** Todas las tablas de datos (`TablaProductos`, `Inventario`, `Compras`, `DialogoKardex`, `TablaReporte`) usan `<thead>` y `<th>`. Mejoras pendientes: `scope="col"` en todas y `aria-sort` en `TablaReporte` (`N-M03`).
- **Encabezados:** **✘** Dobles `<h1>` en `/productos`, `/reportes` y `/ajustes` (`N-A03`), falta `<h2>` en sección compacta de `/salon` (`M-02`), `<h2>` antes de `<h1>` en `/ingreso`, y `<h4>` bajo `<h2>` en tickets (`N-B05`).
- **Gráficos SVG de reportes:** **✘** Sin alternativa textual real ni eje de horas (`N-A01`) y rotos visualmente por `--accion` (`N-C01`).

---

## 6. Tabla de tamaños de pantalla (análisis estático CSS)

Leyenda: **✔** correcto sin cortes ni desbordes · **⚠** funcional sin desborde pero con ajuste pendiente · **✘** defecto visual o funcional grave en ese ancho.

| Pantalla | 360 px | 390 px | 768 px | 1024 px | 1366 px | 1920 px | 3840 px (TV 4K) | Observaciones clave por CSS |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | --- |
| **`/ingreso`** | ✔ | ✔ | ✔ | ⚠ | ✔ | ✔ | ⚠ | Banda foto arriba en móvil (`h-44 sm:h-56`) y `<main flex-1>` resuelven el espacio vacío. 1024 px: `TarjetaUsuarioPin` sin `truncate` en 3 col (`M-08`). 3840 px: panel fijo en `620 px` (`16 %`) y fuente base 16 px (`M-09`). |
| **`/cambiar-clave`** | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ⚠ | Caja centrada `max-w-[26rem]` con `px-4 py-8`, sin desbordes en ningún ancho; en 4K queda pequeña con fuente fija 16 px (`M-09`). |
| **`/salon`** | ⚠ | ⚠ | ✔ | ⚠ | ✔ | ✔ | ⚠ | Menú usuario y tarjetas compactas ya resueltos (`C-03`, `C-04`). 360–390 px: `BarraInferior` en `10 px` (`M-10`) y `order-3` en `BarraSuperior` (`M-12`). 1024 px: barra de filtros sin `lg:flex-wrap` comprime la leyenda (`A-11`). 3840 px: 15 columnas de 228 px (`M-09`). |
| **`/caja`** | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ⚠ | `AperturaCaja` (`max-w-[44rem]`), `ResumenTurno` y `PanelCobros` (`max-w-[84rem]`), pie pegajoso `bottom-[56px] lg:bottom-0` sobre `BarraInferior`, `ContadorDenominaciones` pasa de 1 a 2 col en `sm:`. Sin recortes. En 4K fuente fija 16 px (`M-09`). |
| **`/productos`** | ⚠ | ⚠ | ✔ | ✔ | ✔ | ✔ | ⚠ | Todas las tablas (`TablaProductos`, `Inventario`, `Compras`, `DialogoKardex`) tienen `overflow-x-auto` con `min-w-[40rem]`/`[32rem]` ✔. 360–390 px: buscador crudo (`N-A06`) y `<label min-w-[12rem]>` sin `max-w-full`; doble `<h1>` (`N-A03`). |
| **`/clientes`** | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ⚠ | Maestro-detalle `grid-cols-1 lg:grid-cols-12`, lista con `max-h-[65dvh] overflow-y-auto`, `PanelReservas` con barra `flex-wrap` y agenda `1/2/3` cols. Sin cortes ni scroll horizontal. |
| **`/reportes`** | **✘** | **✘** | **✘** | **✘** | **✘** | **✘** | **✘** | **Gráficos SVG rotos en todos los anchos** por `var(--accion)` inexistente (`N-C01`) y filtros sin fondo por `var(--fondo)`. Además en 360–390 px la tabla de Turnos (6 cols) con `min-w-[20rem]` se aprieta sin activar scroll (`N-M03`). |
| **`/ajustes`** | ⚠ | ⚠ | ⚠ | ⚠ | ⚠ | ⚠ | ⚠ | Navegación móvil lista → detalle (`lg:hidden`) + lateral en `lg:` (`w-56`). En 360–390 px sin desborde horizontal, pero **doble montaje móvil+escritorio** duplica IDs de formulario (`N-M07`), `CampoPin` con teclado queda apretado en `sm:grid-cols-2` (`N-M05`) y `SeccionSucursal`/`Tarifas`/`Mesas` tienen campos rotos por filtro (`N-C02`, `N-C03`). |

---

## 7. Cumplimiento de reglas de diseño (`AGENTS.md` #7 y #8)

| Regla | Estado | Evidencia en el código actual |
| --- | :---: | --- |
| Sin Inter / Geist / Space Grotesk | **✔** | `Bricolage Grotesque`, `Atkinson Hyperlegible Next` y `Chivo Mono` (`styles/fuentes.ts`). |
| Sin degradados (`linear-gradient` / `bg-gradient-*`) | **✔** | 0 ocurrencias en todo `frontend/src/`. |
| Sin emojis | **✔** | 0 emojis en interfaz y código; solo íconos SVG propios (`icono.tsx`) y caracteres tipográficos sobrios (`·`, `—`, `↑`, `↓`). |
| Sin glassmorphism (`backdrop-blur`) | **✔** | 0 ocurrencias en todo `frontend/src/`. |
| Sin paleta violeta-negro | **✔** | Paleta neutra negro/grafito o marfil/blanco + acento naranja `--neon` y foco `--pano`; púrpura restringido a `RESERVADA`. |
| Sin animaciones en todo + `prefers-reduced-motion` | **✔** | Solo `pulso-estado-mesa`, `animate-pulse` en esqueletos y `transition-colors` en `BotonNav`, todos neutralizados por `@media (prefers-reduced-motion: reduce)` (`tokens.css:80-89`). |
| Mensajes y confirmaciones centrados (sin toasts laterales) | **✔** | 100 % a través de `ProveedorDialogo` / `<Dialogo>` centrado con Radix Dialog. |
| Objetivos táctiles ≥ 44 px | **✔** | Cumplido en todo `frontend/src/` (pendiente recompilar `.next`, `C-05`). |
| Coherencia visual entre pantallas (modo claro y oscuro) | **✘** | Inconsistencias en pantallas nuevas: tokens inexistentes `--accion`/`--fondo` en `/reportes` (`N-C01`), `border-[var(--lin)]` en `/reportes` (`N-A08`), dobles `<h1>` con estilos divergentes (`N-A03`), clase inexistente `titulo-sm` en Tarifas (`N-B01`), buscador crudo en Productos (`N-A06`) y texto técnico «backend» (`N-B01`). |
| Idioma español (`lang="es"`) | **✔** | `<html lang="es">` y toda la interfaz en español. |

---

## 8. Plan de corrección priorizado antes de liberar

1. **Bloqueantes funcionales (corregir primero):**
   - **N-C01:** Sustituir `var(--accion)` → `var(--neon)` (con `fillOpacity` en `MapaCalorMesas`) y `var(--fondo)` → `var(--bg)` en `/reportes`.
   - **N-C02:** Reemplazar `CampoTexto` por `<input type="time">` (o `CampoHora`) en `SeccionSucursal:121` y `SeccionTarifas:307,317`.
   - **N-C03:** Cambiar `CampoNombre` → `CampoTexto` (`nombreCosa` o `textoLibre` en negocio) en los 7 formularios de Ajustes que admiten dígitos/símbolos.
   - **C-05:** Ejecutar `pnpm --filter @taco/frontend build` tras aplicar los cambios.
2. **Accesibilidad y validación de alto impacto:**
   - **N-A01:** Añadir alternativa textual real, leyenda y eje de horas en los dos SVG de `/reportes`.
   - **N-A02 + A-09:** Parametrizar `autoComplete` en `CampoCorreo` (defecto `'email'`), pasar `new-password` en `SeccionUsuariosRoles:306` y omitir `e.preventDefault()` al pegar en `use-campo.ts` cuando `selectionStart === null`.
   - **N-A03 + M-02:** Quitar los `<h1>` duplicados de Productos, Reportes y Ajustes; añadir skip link en `LayoutOperacion` y `<h2>` en sección compacta del Salón.
   - **N-A04 + N-A05:** Pedir `confirmar()` al desactivar usuario o forzar cambio de clave; validar con Zod y mostrar `mensajeError` en todos los formularios de Ajustes.
   - **N-A06 + N-A07 + N-A08 + N-A09:** Migrar buscador de Productos a `CampoTexto`; ajustar `--ocupada` oscuro a `#ff5247` y `--linf` a `#76767c`/`#83837e`; soportar documento alfanumérico para Pasaporte/CEX.
   - **A-10 + A-11:** Resolver parada invisible de `sr-only` en `CampoPin` y agregar `lg:flex-wrap` en la barra de filtros de `/salon`.
3. **Pulido antes de entrega final:**
   - **N-M01…N-M11:** `aria-label` contextual en listas/tablas, `Tabs` de Radix en Productos/Clientes, `aria-sort` y `min-w-[38rem]` en `TablaReporte`, `textoLibre` en Razón Social y Ticket, evitar doble montaje en `/ajustes`, preservar clave idempotencia en `DialogoCobrarFiado` y limpiar código muerto (`B-06`).
