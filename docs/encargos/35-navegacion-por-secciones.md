# Encargo 35 — Menú por secciones (Inventario y Sistema aparte)

El menú tiene 6 íconos (Salón, Caja, Productos, Clientes, Reportes, Ajustes) y dentro de Productos y Ajustes hay pestañas que el dueño quiere como secciones propias. Referencia del propio dueño: sus otros sistemas agrupan el menú lateral por bloques (p. ej. MENÚ / FINANZAS / SISTEMA, con Usuarios, Roles y permisos, Configuración y Bitácora bajo SISTEMA).

Solo frontend. Respeta tokens (claro/oscuro), 44 px táctil, `aria-*` en español, `prefers-reduced-motion`, y que todo sea **100 % responsivo**.

## Nueva estructura

| Grupo | Sección | Ruta | Contenido (mover, no reescribir) |
| --- | --- | --- | --- |
| Operación | Salón | `/salon` | igual |
| Operación | Ventas | `/ventas` | **la crea otro agente** (encargo 34); tú solo pon el enlace con un ícono nuevo `ventas` (bolsa/ticket) |
| Operación | Caja | `/caja` | igual |
| Operación | Clientes | `/clientes` | igual (clientes y reservas) |
| Inventario | Catálogo | `/catalogo` | pestaña Catálogo de Productos |
| Inventario | Inventario | `/inventario` | pestaña Inventario |
| Inventario | Compras | `/compras` | pestaña Compras |
| Inventario | Proveedores | `/proveedores` | pestaña Proveedores |
| Gestión | Reportes | `/reportes` | igual |
| Sistema | Usuarios y roles | `/sistema/usuarios` | sección de Ajustes |
| Sistema | Bitácora | `/sistema/bitacora` | sección de Ajustes |
| Sistema | Dispositivos | `/sistema/dispositivos` | sección de Ajustes |
| Configuración | Ajustes | `/ajustes` | quedan Sucursal, Sucursales, Mesas y zonas, Tarifas, Ticket |

- Extrae cada pestaña de `views/pantalla-productos.tsx` y cada sección movida de `views/pantalla-ajustes.tsx` a su propia vista/página sin duplicar lógica (los componentes ya existen en `components/productos/` y `components/ajustes/`). Mantén diálogos, exportar a Excel y filtros de cada una.
- **Redirecciones**: `/productos` → `/catalogo` (y `/productos?pestana=…` a la sección correspondiente si existe ese parámetro); enlaces internos que apunten a Productos o a esas secciones de Ajustes deben actualizarse (busca con grep).
- **Permisos**: cada enlace se muestra solo si el usuario tiene el permiso de esa pantalla (usa los mismos que hoy decide qué pestaña/sección ve). Un grupo sin enlaces visibles no se muestra. Un cajero verá, por ejemplo, solo Operación.

## Menú lateral (escritorio, `components/layout/barra-lateral.tsx`, `constants/enlaces-nav.ts`)

- Define los enlaces con su grupo en `constants/enlaces-nav.ts` (una sola fuente para lateral, inferior y título de la barra superior; revisa `tituloDesdeRuta` en `proteger-operacion.tsx`).
- **Dos modos**, con botón para alternar y recordado en `localStorage`:
  - **Expandido** (~220 px): nombre del grupo en pequeño y mayúsculas, ícono + texto por sección, activo resaltado.
  - **Compacto** (el riel actual de 88 px): solo íconos con tooltip; separador fino entre grupos.
  - Por defecto expandido desde 1440 px, compacto entre 1024 y 1439.
- Sigue fijo al desplazar (`lg:sticky lg:top-0 lg:h-dvh`, ya está) y con scroll interno propio si no cabe.

## Teléfono y tablet (`components/layout/barra-inferior.tsx`)

- Barra inferior con 4 accesos (Salón, Ventas, Caja, Clientes — o los primeros 4 permitidos) + **Más**, que abre una hoja desde abajo con todos los grupos y secciones (misma lista agrupada), cerrable con gesto/botón/Escape, con foco atrapado.
- Revisa cada pantalla movida a 375, 768 y 1024 px: nada se desborda, las filas de pestañas usan `FilaDesplazable`.

No toques `components/layout/barra-superior.tsx` salvo lo mínimo para el título; no toques `components/caja/*`, `components/salon/*` ni nada de `/ventas` (otro agente trabaja ahí).

## Verificación

`pnpm --filter @taco/frontend typecheck` y `lint` — **pega el final real de la salida en tu resumen**. Comprueba en navegador (Playwright) cada ruta nueva y cada redirección a 375, 768, 1366 y 1440 px. No hagas commits, no instales nada, no toques backend ni la base. Resumen en español con archivos cambiados.
