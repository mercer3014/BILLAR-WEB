# Encargo 15 — Nivel 5: completar cuentas y cobros

**Agente:** Claude CLI (sonnet) · **Escribir en:** `backend/src/`, `backend/test/`, `backend/prisma/demo.ts`, `backend/prisma/semilla.ts`, `shared/src/`, `shared/test/`, `frontend/src/`.

Reglas comunes (igual que los encargos 13 y 14): capas `controllers/ → services/ → models/`, Zod en `shared/src/schemas/`, `@Requiere` en toda escritura, bitácora, transacciones, `Prisma.Decimal`, eventos en vivo, diálogos centrados, 44 px, oscuro y claro, 360–1920 px, teclado correcto en cada campo. **No cambies `schema.prisma` ni migraciones.** Lee el código del nivel 3 (`services/cuentas.service.ts`, `cobros.service.ts`, `components/salon/dialogo-*.tsx`) y reutilízalo.

## Qué hacer

1. **Anular cuenta** (`POST /cuentas/:id/anular`, motivo obligatorio): solo cuentas sin pagos confirmados. Cierra la sesión de mesa sin cobrar, devuelve el stock de los items, libera la mesa. Permiso nuevo `cuentas.anular` (agrégalo a `shared/src/constants/permisos.ts`, a `ROLES_INICIALES` para Dueño y Encargado y al catálogo de `semilla.ts`; que `semilla.ts` siga siendo idempotente y ejecútala). Botón "Anular cuenta" en el diálogo de cobro o en la tarjeta, con confirmación centrada.
2. **Pago mixto en pantalla**: en el diálogo de cobrar, "Agregar otro método" para dividir el total; muestra lo que falta; efectivo calcula cambio; QR/tarjeta/transferencia piden referencia.
3. **Descuentos** (`cuentas.descuento`): por item o a la cuenta, porcentaje o monto, motivo obligatorio; recalcula totales; modelo `Descuento`.
4. **Fiado** (`cuentas.fiar`): cobrar a cuenta de un cliente con `limite_credito`; rechaza si supera el límite (409). Buscador de cliente en el diálogo de cobro. Saldo pendiente visible en el cliente.
5. **Traspaso de mesa** (`mesas.abrir`): mover una partida en curso a otra mesa libre (`TraspasoMesa`), el tiempo sigue; botón en la tarjeta ocupada.
6. **Ticket de cobro**: tras cobrar, botón "Imprimir ticket" con vista `@media print` de 80 mm (o 58 mm según `configuracion_ticket.ancho_papel`): negocio, sucursal, N.º de cuenta, mesa, tiempo, items, descuentos, pagos, cambio, fecha y hora La Paz. Registrar `Comprobante` tipo ticket/nota de venta y `veces_impreso`; reimpresión con `comprobantes.reimprimir`.
7. **Cambio de clave obligatorio**: `POST /auth/cambiar-clave` (clave actual + nueva, mínimo 10 caracteres, distinta de la actual, argon2id) y pantalla `/cambiar-clave` a la que el frontend redirige cuando `debeCambiarClave` es true. También accesible desde el menú de usuario.
8. **Pendientes de seguridad anotados**: crear mesa con `tarifaId` exige `tarifas.editar`; `montoSchema` limita de verdad a 2 decimales y a un máximo razonable.

## Pruebas

Anular con pago confirmado → 409; fiado sobre el límite → 409; descuento sin permiso → 403; pago mixto que no cubre → 400; cambiar clave con la actual errónea → 401. Verificación con las cuatro órdenes de siempre y `curl` contra `http://localhost:3020/api/v1` (admin@gmail.com / admin123454321). No hagas commits ni instales nada. Resumen en español al final.
