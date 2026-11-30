# Encargo 34 — Ventas de mostrador y lista "Por cobrar"

Hoy todo se vende a una mesa. El dueño necesita **vender productos sueltos sin mesa** (un jugador que quiere pagar algo aparte, alguien que pasa por la barra) y poder **cobrar o anular las cuentas pendientes sin mesa** (p. ej. las que salen de "Dividir cuenta").

Lee `AGENTS.md`. Capas controller → service → model, Zod en `shared`, permisos con `@Requiere`, bitácora, transacción con bloqueo, `Prisma.Decimal`, idempotencia como en cobrar. Reutiliza lo que existe: `CuentasService` (`agregarItem`, `lineasDeSalida`, `recalcularTotales`, `exigirTurnoAbierto`), `CobrosService.cobrar`, `DialogoCobrar`, `DialogoCobrado`, `components/salon/catalogo-mesa.tsx`. **No hagas migraciones** (`Cuenta.origen = MOSTRADOR` y `mesa_id = null` ya existen).

## Backend

1. `POST /ventas` (`@Requiere('cuentas.agregar_item')`): cuerpo `{ items: [{ productoId, cantidad }], clienteId?, nota?, claveIdempotencia? }` (1–50 ítems, sin repetidos). En **una transacción**: exige turno abierto, crea cuenta `MOSTRADOR` sin mesa, agrega cada ítem con la misma lógica de stock/combos que `agregarItem` (si falta stock de uno, no se crea nada y el error dice cuál), recalcula y devuelve `DetalleCuenta`. Bitácora `ventas.crear`. Evento de caja para que "Por cobrar" se actualice.
2. `GET /ventas?desde&hasta&estado` (`@Requiere('cuentas.cobrar')`): ventas de mostrador de la sucursal (por defecto la jornada actual): número, hora, ítems resumidos, total, estado (ABIERTA/COBRADA/CREDITO/ANULADA), métodos de pago, cajero, cliente, `cuentaOrigenNumero` si salió de una división. Paginado, máx. 200.
3. Cobrar y anular usan las rutas existentes (`/cuentas/:id/cobrar`, `/cuentas/:id/anular`).
4. Pruebas (estilo `backend/test/`): venta con 2 productos descuenta stock; sin stock → no crea nada; sin turno → 409; sin permiso → 403; idempotencia.

## Frontend

### Pantalla `/ventas` (nueva ruta en `app/(operacion)/ventas/page.tsx`, vista `views/pantalla-ventas.tsx`)

Punto de venta rápido, mismo lenguaje visual que el detalle de mesa:
- **Izquierda**: el catálogo (reutiliza `CatalogoMesa` o extrae un componente común; un toque agrega 1, con buscador y categorías, scroll propio).
- **Derecha**: el **ticket** en curso: líneas con − / + / basurero, cliente opcional (buscador de clientes, para fiado), nota opcional, total grande y botón **Cobrar Bs X**. El ticket vive en el navegador hasta cobrar (en `sessionStorage` para no perderlo al recargar). Al pulsar Cobrar: `POST /ventas` y abre `DialogoCobrar` sobre la cuenta creada; al cobrar, `DialogoCobrado` (con imprimir comprobante) y el ticket se vacía. Si cierra el cobro sin cobrar, la venta queda en "Por cobrar" (avísalo en el diálogo).
- **Pestaña o panel "Ventas de hoy"** (con `FilaDesplazable` si hay pestañas): lista de `GET /ventas` con número, hora, total, estado y método; tocar una abre su detalle con reimprimir comprobante, y si está abierta, Cobrar / Anular.
- Responsivo: en teléfono, catálogo arriba y una barra inferior fija "Ticket · 3 productos · Bs 42 →" que abre el ticket en hoja.
- Atajos de teclado en escritorio: `F2` buscar, `Enter` en el buscador agrega el primer resultado.

### "Por cobrar" clicable (barra superior y Caja)

- La métrica **Por cobrar** de `components/layout/barra-superior.tsx` pasa a ser un botón que abre un **panel lateral** (hoja desde la derecha; en teléfono, desde abajo) con todas las cuentas abiertas de la sucursal (`GET /cuentas/por-cobrar`, amplíalo si le faltan datos): mesa o "Mostrador", número, "Dividida de la cuenta #N" si aplica, antigüedad ("hace 25 min"), saldo. Acciones por fila: **Ir a la mesa** (si tiene mesa), **Cobrar** (abre `DialogoCobrar`) y **Anular** (basurero rojo, pide motivo con opciones rápidas como `DialogoMotivo`; permiso `cuentas.anular`).
- El aviso de Caja "Hay 2 cuentas abiertas… cuenta N.º 17, cuenta N.º 18" (`components/caja/…`) muestra cada cuenta como enlace/botón que abre ese mismo panel.

No toques la navegación lateral/inferior ni `constants/enlaces-nav.ts`: otro agente está reorganizando el menú y agregará el enlace "Ventas" a `/ventas`.

## Verificación

`pnpm --filter @taco/shared build && test`, backend `typecheck && test`, frontend `typecheck && lint` — **córrelos de verdad y pega el final de la salida en tu resumen**. Prueba a 1366×768 y 375 px, claro y oscuro. No hagas commits, no instales nada, no toques la base ni uses curl. Resumen en español con archivos cambiados.
