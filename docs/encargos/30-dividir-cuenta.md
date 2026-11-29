# Encargo 30 — Dividir cuenta

Hoy el botón **Dividir cuenta** del detalle de mesa (`frontend/src/components/salon/panel-estado-mesa.tsx`) está deshabilitado con "próximamente". Hay que hacerlo funcionar de punta a punta. Caso real: en la mesa juegan 3 amigos, uno se va antes y quiere pagar solo sus cervezas; el resto sigue en la mesa.

Lee antes `AGENTS.md` y respeta las capas (controller → service → model), Zod en `shared`, permisos con `@Requiere`, bitácora y transacción con el bloqueo de cuenta que ya usan `agregarItem`/`anularItem` en `backend/src/services/cuentas.service.ts`.

## Regla de negocio

- El esquema ya tiene `Cuenta.cuenta_origen_id` (relación `division_cuenta`). Úsalo; **no hagas migraciones**.
- Solo hay una cuenta ABIERTA por mesa (índice `cuenta_una_abierta_por_mesa`), así que la cuenta nueva va **sin mesa** (`mesa_id = null`), `origen = MOSTRADOR`, `cuenta_origen_id = <original>`, misma sucursal, jornada y turno abierto, `numero` siguiente como en `crearConsumo`, `cliente_id` opcional.
- Se mueven ítems **ACTIVO** de tipo PRODUCTO o SERVICIO. El **tiempo de mesa (TIEMPO) no se divide**: se queda en la cuenta original.
- Se puede mover un ítem completo o **parte de su cantidad** (p. ej. 2 de 5 cervezas): el original baja su cantidad y subtotal y se crea un ítem nuevo en la cuenta nueva con el mismo producto, precio, costo y quien lo agregó; cantidades con 3 decimales, montos con `Prisma.Decimal`, sin errores de redondeo (la suma de ambos subtotales = subtotal original).
- **No toca el inventario** (el stock ya se descontó al agregar).
- Rechazar con error de negocio claro (400/409, mensaje en español):
  - cuenta que no está ABIERTA;
  - cuenta con pagos registrados;
  - ítems con descuento propio, o cuenta con descuentos generales ("Quita el descuento antes de dividir");
  - ítem que no es de la cuenta, anulado, de tiempo, cantidad ≤ 0 o mayor a la del ítem;
  - mover **todos** los ítems y dejar la original sin nada que cobrar si tampoco tiene tiempo (no tiene sentido);
  - lista vacía o con ítems repetidos (Zod).
- Recalcular totales de ambas cuentas (`recalcularTotales`), registrar en bitácora (`cuenta.dividir` con origen, nueva, ítems y montos) y emitir el evento de tiempo real que ya se emite al cambiar una cuenta, para que el salón y "Por cobrar" se actualicen.
- Idempotencia como en cobrar (`claveIdempotencia` opcional en el cuerpo): un doble clic no debe crear dos cuentas.

## API

`POST /cuentas/:id/dividir` con `@Requiere('cuentas.cobrar')` (quien cobra puede dividir). Cuerpo (schema en `shared/src/schemas/`, exportado en el index):

```json
{ "items": [{ "itemId": "uuid", "cantidad": 2 }], "clienteId": "uuid opcional", "claveIdempotencia": "opcional" }
```

Responde `{ original: DetalleCuenta, nueva: DetalleCuenta }` (mismo tipo que `GET /cuentas/:id`).

## Frontend

- Habilita **Dividir cuenta** (si el usuario tiene `cuentas.cobrar` y hay ítems divisibles; si no, deshabilitado con `title` que diga por qué). Quita los textos "próximamente".
- Diálogo compacto (como los del encargo 29, que quepa en 1366×768 sin scroll para ~10 ítems; con más, la lista se desplaza dentro del diálogo): lista de ítems divisibles con casilla y un selector de cantidad (− n +, máx. la del ítem) para los que tienen cantidad > 1; abajo "Cuenta nueva: Bs X · Queda en la mesa: Bs Y" en vivo.
- Botones: **Dividir y cobrar** (principal: divide y abre de inmediato el diálogo de cobro existente sobre la cuenta nueva) y **Solo dividir** (la cuenta nueva queda en "Por cobrar" / caja).
- Errores en el mismo diálogo, estado "Dividiendo…", botón bloqueado mientras se envía.
- En el detalle de una cuenta que salió de una división, muestra "Dividida de la cuenta #N".

## Pruebas

Backend (estilo de `backend/test/`): división parcial y total de ítems con totales correctos en ambas cuentas; tiempo no se mueve; rechazo con pagos, con descuentos, ítem ajeno, cantidad excedida; sin permiso → 403; idempotencia. Shared: schema.

Verifica con las órdenes de siempre: `pnpm --filter @taco/shared build && pnpm --filter @taco/shared test`, `pnpm --filter backend typecheck && pnpm --filter backend test`, `pnpm --filter frontend typecheck && pnpm --filter frontend lint` (ajusta a los nombres reales del `package.json`). No hagas commits, no instales dependencias, no toques la base de datos ni uses curl. Resumen final en español.
