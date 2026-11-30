# Encargo 36 — Comanda a barra

Cuando se carga una bebida o un preparado a una mesa (o a una venta de mostrador), la barra se entera por gritos. Hace falta una **pantalla de barra** en tiempo real: lo pendiente por preparar y entregar.

Lee `AGENTS.md`. Capas, Zod en `shared`, `@Requiere`, bitácora, transacciones, tiempo real con los eventos existentes (`EVENTOS_*` en `shared/src/schemas/*.schema.ts` y el emisor del backend). **Sí puedes crear una migración** (`backend/prisma/migrations/<fecha>_comanda_barra/`), con `prisma migrate dev --create-only` o a mano, y actualizar `schema.prisma`; nada destructivo.

## Datos

- `Producto.va_a_barra Boolean @default(false)`: el producto requiere preparación/entrega desde barra. En el diálogo de producto, una casilla "Va a barra (comanda)"; en el diálogo de categorías, un botón "Marcar todos los de esta categoría". En la demo (`backend/prisma/demo.ts`), marca cervezas, tragos y preparados.
- En `ItemCuenta`: `estado_barra` (enum `EstadoBarra`: `PENDIENTE`, `LISTO`, `ENTREGADO`; null si no va a barra), `listo_en`, `entregado_en`, `listo_por_id`. El disparador `item_cuenta_congelado` solo congela cantidad/precio/cuenta/producto/subtotal: estas columnas sí se pueden actualizar (compruébalo con una prueba de reglas si existe `db:probar-reglas`).
- Al agregar un ítem (mesa, venta de mostrador, división) de un producto `va_a_barra`, nace `PENDIENTE`. En una **división de cuenta**, el ítem nuevo conserva el estado del original. Un ítem anulado desaparece de la barra.

## API

- `GET /barra` (`@Requiere('barra.ver')`): ítems `PENDIENTE` y `LISTO` (y `ENTREGADO` de los últimos 15 min) de la sucursal, con mesa o "Mostrador N.º", producto, cantidad, nota de la cuenta, hora del pedido y quién lo cargó.
- `POST /barra/items/:id/listo` y `POST /barra/items/:id/entregado` (`barra.ver`); también una acción para marcar **todo un pedido** (todos los ítems pendientes de una cuenta) como listo. Transiciones válidas solo hacia adelante (y "deshacer listo" en los 30 s siguientes).
- Nuevo permiso `barra.ver` en `shared/src/constants/permisos.ts` (módulo `salon`), otorgado por defecto a Dueño, Encargado y Cajero, y un rol de sistema nuevo **Barra** con `barra.ver` y lo mínimo para ver el salón. Asegura que los roles existentes en la base lo reciban (migración de datos o el mecanismo que use el proyecto para sincronizar permisos; revisa cómo se crearon).
- Evento de tiempo real `barra:cambio` al agregar, anular o cambiar estado.

## Pantalla `/barra` (grupo Operación del menú, ícono nuevo `barra`)

- Pensada para una **tablet en la barra**, también usable en teléfono y escritorio, claro y oscuro.
- Dos columnas (en teléfono, pestañas con `FilaDesplazable`): **Por preparar** y **Listo para entregar**. Tarjetas agrupadas por mesa/venta: "Pool 3 · hace 4 min", líneas con foto pequeña, cantidad grande y nombre. Toque en una línea → listo; botón "Todo listo" por tarjeta; en Listo, "Entregado".
- Antigüedad con color: normal < 5 min, ámbar 5–10, rojo > 10 (actualiza cada segundo con el reloj global `hooks/reloj-tic-global.ts`, sin bucles).
- **Sonido** corto al llegar un pedido nuevo (Web Audio, sin archivos externos), con interruptor de silencio recordado en `localStorage`; también vibración en móvil si está disponible.
- Sin pedidos: estado vacío amable. Sin conexión: aviso y reintento.

## Detalle de mesa y Ventas

En la cuenta de la mesa (`panel-cuenta-mesa.tsx`) y en "Ventas de hoy", cada ítem que va a barra muestra un chip pequeño: "En barra" / "Listo" / "Entregado".

## Pruebas

Backend: ítem de producto `va_a_barra` nace PENDIENTE; uno normal, null; listo/entregado y transición inválida; anulado no aparece; permiso 403. Shared: esquemas.

## Verificación

shared build+test, backend typecheck+test, frontend typecheck+lint — **pega la salida final real**. No hagas commits, no instales nada, no uses curl ni toques la base de desarrollo (la migración se aplica después). Resumen en español con archivos cambiados. No agregues nada de SIAT, meseros ni propinas.
