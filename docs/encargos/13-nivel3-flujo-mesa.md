# Encargo 13 — Nivel 3: abrir mesa, agregar consumo y cobrar

**Agente:** Claude CLI (sonnet) · **Escribir en:** `backend/src/`, `backend/test/`, `backend/prisma/demo.ts`, `shared/src/`, `shared/test/`, `frontend/src/`. Lee `AGENTS.md`, `README.md`, `backend/prisma/schema.prisma` (modelos `Cuenta`, `SesionMesa`, `PausaSesion`, `ItemCuenta`, `Pago`, `MetodoPago`, `Producto`, `MovimientoInventario`, `TurnoCaja`, `Jornada`, `Correlativo`, `ClaveIdempotencia`) y `backend/prisma/sql/reglas-base.sql` (triggers que ya protegen contra doble cobro y cuentas duplicadas).

Sigue la estructura por capas que ya existe: `controllers/` → `services/` → `models/`, esquemas Zod en `shared/src/schemas/`, permisos con `@Requiere`, bitácora en cada escritura, eventos de Socket.IO (`EVENTOS_SALON`) para que el salón se actualice en vivo. **No cambies `schema.prisma` ni migraciones**: si algo falta, anótalo.

## Backend

| Ruta | Permiso | Qué hace |
|---|---|---|
| `POST /mesas/:id/abrir` | `mesas.abrir` | Mesa libre → cuenta (origen MESA, correlativo) + `sesion_mesa` EN_JUEGO con foto de la tarifa (`tarifa_aplicada`). Modalidad LIBRE o por minutos contratados. Requiere jornada y turno abiertos (409 claro si no). |
| `POST /cuentas` | `cuentas.agregar_item` | Cuenta de consumo para mesas que no cobran tiempo (barra, karaoke de consumo). |
| `GET /cuentas/:id` | sesión | Detalle: items activos, tiempo calculado **ahora** con `calcularCobroTiempo` de shared, totales, pagos. |
| `POST /sesiones-mesa/:id/pausar` y `/reanudar` | `mesas.abrir` | `pausa_sesion`; el tiempo pausado no se cobra. |
| `GET /productos?buscar=&categoria=` | sesión | Catálogo activo de la sucursal con precio y stock. |
| `POST /cuentas/:id/items` | `cuentas.agregar_item` | Producto y cantidad → `item_cuenta` + salida en `movimiento_inventario` si controla stock (rechaza stock insuficiente con 409); recalcula totales. |
| `POST /cuentas/:id/items/:itemId/anular` | `cuentas.anular_item` | Motivo obligatorio; devuelve el stock. |
| `GET /metodos-pago` | sesión | Activos de la organización, ordenados. |
| `POST /cuentas/:id/cobrar` | `cuentas.cobrar` | Cierra la sesión de mesa con el tiempo calculado en el servidor (nunca confiar en montos del cliente), agrega el item de TIEMPO, registra uno o varios pagos (efectivo: `monto_recibido` y `cambio`), cierra la cuenta y libera la mesa. **Idempotente** con `claveIdempotencia` (cabecera o cuerpo). La suma de pagos debe cubrir el total (400 si no). |

Todo en transacción. Montos con `Prisma.Decimal`, nunca `number` en la base. Si la demo no tiene métodos de pago (Efectivo, QR, Tarjeta) ni productos con categorías, agrégalos en `demo.ts` de forma idempotente (como `asegurarAdministrador`).

Pruebas en `backend/test/`: abrir mesa ocupada → 409; cobrar dos veces con la misma clave → un solo pago; cobrar con pagos insuficientes → 400; cajero sin `cuentas.anular_item` → 403; agregar sin stock → 409.

## Frontend

En `components/salon/tarjeta-mesa.tsx`, `tarjeta-compacta.tsx` y `views/pantalla-salon.tsx`:

- Tocar una mesa **libre** abre un diálogo centrado "Abrir Pool 3": modalidad (libre / minutos), jugadores (`CampoEntero`), botón Abrir.
- **Agregar** abre un panel/diálogo con buscador (`CampoTexto`), lista de productos con precio y stock, cantidad con − y +, y Agregar. Muestra lo ya consumido con opción de anular (pide motivo; solo si tiene permiso).
- **Cobrar** abre un diálogo con desglose (tiempo, consumo, total), método de pago, monto recibido con `CampoMonto` (solo efectivo) y cambio calculado; Confirmar cobro. Genera la clave de idempotencia al abrir el diálogo (`crypto.randomUUID()`), deshabilita el botón mientras envía.
- Pausar / reanudar desde la tarjeta ocupada.
- Botones con nombre accesible que incluya la mesa (`aria-label="Cobrar Pool 3"`); la tarjeta libre es un `<button>` enfocable.
- Todo error del servidor en diálogo centrado (`avisar`); nada de avisos laterales. Tras cada acción, invalidar la consulta del salón (el socket también la actualiza).
- Servicios nuevos en `services/cuentas.service.ts`, tipos desde `@taco/shared`.

## Verificación

```bash
pnpm --filter @taco/shared test
pnpm --filter @taco/backend typecheck && pnpm --filter @taco/backend test && pnpm --filter @taco/backend lint
pnpm --filter @taco/frontend typecheck && pnpm --filter @taco/frontend lint
```

Además, con `curl` contra la API que corre en `http://localhost:3020/api/v1` (entra con `admin@gmail.com` / `admin123454321`, guarda la cookie): abre una mesa libre, agrega un producto, cobra en efectivo y confirma que `GET /salon` la muestra libre otra vez. No hagas commits ni instales dependencias. Resumen en español al final.
