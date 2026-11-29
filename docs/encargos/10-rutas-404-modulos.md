# Encargo 10 — Quitar los 404 del menú

**Agente:** Claude CLI (sonnet) · **Escribir solo en:** `frontend/src/`. Lee antes `AGENTS.md`.

## Problema

El menú lateral y la barra inferior (`frontend/src/constants/enlaces-nav.ts`) enlazan a `/caja`, `/productos`, `/clientes`, `/reportes` y `/ajustes`, pero solo existen `app/ingreso` y `app/(operacion)/salon`. Al tocar cualquiera de esos cinco el usuario ve el 404 genérico de Next en inglés ("This page could not be found").

## Qué hacer

1. **Cinco páginas** dentro de `app/(operacion)/` (así heredan barra lateral, barra superior y protección de sesión): `caja`, `productos`, `clientes`, `reportes`, `ajustes`. Cada `page.tsx` solo monta una vista.
2. **Una vista compartida** `views/pantalla-modulo-pendiente.tsx` que reciba título, ícono y lista de funciones. Debe decir con honestidad que el módulo está en construcción (sin datos inventados ni cifras falsas) y mostrar qué incluirá:
   - **Caja:** apertura de turno con fondo inicial, arqueo ciego por denominación (billetes Bs 10–200, monedas Bs 0,10–5), sangrías a caja fuerte, entrega de turno, reportes X y Z.
   - **Productos:** catálogo por categoría, precios, stock con kardex, alertas de stock mínimo.
   - **Clientes:** fichas, crédito con límite, historial de consumo, reservas.
   - **Reportes:** ventas por jornada, uso de mesas por hora, cierres de turno, productos más vendidos.
   - **Ajustes:** sucursales, zonas y mesas, tarifas por franja horaria, usuarios y roles, dispositivos registrados para PIN.
   Incluye un botón "Volver al salón" (`next/link` a `/salon`) de al menos 44 px.
3. **`app/not-found.tsx`** en español con el estilo del sistema (tokens de `styles/tokens.css`, componentes `Boton` e `Icono`): título "Página no encontrada", texto breve y enlaces a `/salon` e `/ingreso`. Debe verse bien en oscuro y claro, de 360 px a 1920 px.
4. Si la barra superior muestra el título de la pantalla según la ruta, que muestre el nombre correcto en cada módulo.
5. `<title>` por ruta: `metadata` con `title.template` `'%s · TACO'` en `app/layout.tsx` y `export const metadata = { title: '<Módulo>' }` en cada página (las páginas son componentes de servidor; la vista puede ser cliente).

## Reglas

- Diseño del sistema: nada genérico de IA (sin degradados, emojis, glassmorphism ni fuentes nuevas), mensajes centrados. Reutiliza `Boton`, `Icono` (agrega íconos al switch si hace falta, mismo estilo de trazo) y las clases `titulo-lg`, `etiqueta`, `texto-secundario`.
- No instales dependencias, no hagas commits, no toques backend ni shared.

## Verificación

```bash
pnpm --filter @taco/frontend typecheck
pnpm --filter @taco/frontend lint
```

Al final, `curl -s -o /dev/null -w "%{http_code}"` contra `http://localhost:5190/{caja,productos,clientes,reportes,ajustes,no-existe}` (el servidor ya corre): las cinco primeras deben dar 200 o 307 (redirección a ingreso si no hay sesión) y `no-existe` 404 con la página nueva.
