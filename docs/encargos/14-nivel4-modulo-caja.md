# Encargo 14 — Nivel 4: módulo de Caja

**Agente:** Claude CLI (sonnet) · **Escribir en:** `backend/src/`, `backend/test/`, `backend/prisma/demo.ts`, `shared/src/`, `shared/test/`, `frontend/src/`. Lee `AGENTS.md`, `docs/arquitectura/investigacion-caja-bolivia.md` (cómo se maneja la caja en Bolivia: arqueo ciego, sangrías, entrega de turno, X/Z, denominaciones BCB) y los modelos `Caja`, `Jornada`, `TurnoCaja`, `ConteoCaja`, `ConteoCajaDetalle`, `Denominacion`, `Arqueo`, `MovimientoCaja`, `MotivoMovimiento`, `Pago` de `schema.prisma`. No cambies el esquema ni las migraciones.

Mismas capas y reglas que el encargo 13 (permisos `caja.*`, bitácora, transacciones, `Decimal`, eventos en vivo).

## Backend

| Ruta | Permiso | Qué hace |
|---|---|---|
| `GET /caja/turno-actual` | `caja.abrir_cerrar` | Turno abierto de la sucursal: cajero, apertura, fondo inicial, cantidad de cobros. Los montos **esperados** solo si tiene `caja.ver_esperado` (para que el arqueo sea ciego). |
| `POST /caja/turnos` | `caja.abrir_cerrar` | Abre turno con fondo inicial contado por denominación (`conteo_caja` APERTURA). Abre la jornada del día si no existe (corte 06:00 America/La_Paz). 409 si ya hay turno abierto. |
| `POST /caja/movimientos` | `caja.movimientos` | Sangría a caja fuerte, ingreso o egreso con motivo y concepto. Rechaza sangrías mayores al efectivo esperado. |
| `GET /caja/reporte-x` | `caja.ver_esperado` | Corte parcial sin cerrar: ventas por método, movimientos, efectivo esperado. |
| `POST /caja/turnos/:id/arqueo` | `caja.abrir_cerrar` | Conteo **ciego** por denominación → `arqueo` con esperado, contado y diferencia; `dentro_tolerancia` según `parametro_sucursal` (o Bs 5 por defecto). |
| `POST /caja/turnos/:id/cerrar` | `caja.abrir_cerrar` | Requiere arqueo; si la diferencia excede la tolerancia exige `caja.aprobar_diferencia`. Fondo para el siguiente turno. Reporte Z en la respuesta. No se puede cerrar con cuentas abiertas del turno (409 con la lista). |

Denominaciones desde la tabla `denominacion` (sembrada en `semilla.ts`). Pruebas: abrir dos turnos → 409; sangría mayor al esperado → 409; cajero sin `caja.ver_esperado` no recibe esperados; cierre con diferencia fuera de tolerancia sin permiso → 403.

## Frontend

Reemplaza el placeholder de `/caja` (`app/(operacion)/caja/page.tsx`) por una pantalla real `views/pantalla-caja.tsx`:

- Sin turno: "Abrir caja" con conteo por denominación (billetes y monedas, cada fila con `CampoEntero` de cantidad y subtotal), total contado.
- Con turno: resumen del turno, lista de movimientos, botones Sangría / Ingreso / Egreso (diálogo centrado con `CampoMonto`, motivo y concepto), Reporte X (solo con permiso), Cerrar caja.
- Cerrar caja: paso 1 conteo ciego (sin mostrar el esperado), paso 2 resultado con diferencia y estado (cuadra / sobrante / faltante), confirmar cierre, mostrar el reporte Z listo para imprimir (`@media print` con ancho de ticket 80 mm).
- Teclado numérico en todos los campos numéricos, 44 px mínimo, oscuro y claro, de 360 px a 1920 px.
- Quita `caja` de `constants/modulos-pendientes.ts`.

## Verificación

Las mismas cuatro de siempre (shared test, backend typecheck/test/lint, frontend typecheck/lint) y con `curl` sobre `http://localhost:3020/api/v1`: abrir turno (si la demo ya tiene uno abierto, ciérralo primero con arqueo), sangría, reporte X, arqueo, cierre. No hagas commits ni instales dependencias. Resumen en español al final.
