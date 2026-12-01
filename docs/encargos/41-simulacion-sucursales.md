# Encargo 41 — Simulación de un día real por sucursal (QA de punta a punta)

El dueño quiere saber si **todo el sistema funciona bien** cuando varias sucursales lo usan a la vez. Cada agente **es una sucursal** y simula una jornada completa de un billar usando la **API real** que corre en local. Las tres sucursales trabajan al mismo tiempo sobre la misma base, así que también se prueba la concurrencia y que ninguna sucursal vea ni toque datos de otra.

Lee `AGENTS.md`. Escribe todo en español.

## Entorno
- API: `http://localhost:3020/api/v1` (NestJS). Frontend: `http://localhost:5190` (Next 16). La base es local: puedes crear datos de prueba sin miedo.
- Las credenciales de prueba están en `backend/prisma/demo.ts` (dueño, encargado y cajeros con PIN por sucursal). Léelas de ahí.
- Para descubrir rutas y cuerpos, lee los controladores (`backend/src/controllers`) y los DTO/esquemas de `shared/`. Los servicios del frontend (`frontend/src/services/*.service.ts`) muestran cómo los llama la interfaz: imita esas llamadas y sus encabezados (sucursal activa, token, etc.).
- Escribe tus scripts (Node 24 con `fetch`, o `curl`) en `qa/simulacion/<tu-sucursal>/` y ejecútalos. **No edites código del sistema** (`backend/`, `frontend/`, `shared/`): solo reporta. Si un fallo te bloquea, sigue con el resto del guion.

## Reparto
- **Cursor (composer-2.5)** → Sucursal **Centro (CEN)**. Cajera Mariela por PIN además del dueño.
- **Grok (grok-4.7-high)** → Sucursal **Equipetrol (EQU)**. Cajera Carla por PIN y el encargado Jorge.
- **Gemini** → Sucursal **Plan 3000 (P3K)**. Solo el dueño (no tiene cajeros): prueba también crear un usuario cajero para esa sucursal.

## Guion de la jornada (hazlo en orden, con datos realistas en Bs)
1. **Ingreso**: dueño por correo/contraseña; cambiar a tu sucursal; cajero por PIN si aplica. Prueba también credenciales incorrectas (mensaje en español, sin filtrar datos).
2. **Apertura de caja** con monto inicial. Intenta abrir una segunda caja igual (debe rechazarse con un mensaje claro).
3. **Salón**: abre 3–4 mesas de billar con cliente y sin cliente; pausa y reanuda una; cambia una cuenta de mesa; agrega consumos (productos) a las mesas; aplica un descuento si existe; cierra y cobra cada mesa con distintos métodos de pago (efectivo con vuelto, QR/tarjeta, mixto si existe, a cuenta de cliente con crédito).
4. **Ventas de mostrador**: 4–5 ventas sueltas, una con cliente, una anulada si se puede.
5. **Clientes**: crea uno, búscalo, cárgale una venta a crédito y registra su pago.
6. **Inventario**: revisa que el stock baje con cada venta; registra una compra a proveedor y verifica que suba; registra una merma.
7. **Movimientos de caja**: gasto menor, adelanto, sangría; uno que supere el monto que requiere autorización.
8. **Reservas** (si existen): crea y cancela una.
9. **Cierre de caja**: arqueo con diferencia pequeña; verifica que el esperado cuadre con lo que vendiste (calcula tú el total y compáralo).
10. **Reportes y panel**: compara ventas del día, por método de pago y por mesa con tus cálculos. Revisa la bitácora.
11. **Aislamiento**: con el token de tu sucursal intenta leer o modificar mesas, ventas o caja de OTRA sucursal (usa ids que veas en listados del dueño). Debe fallar con 403/404.
12. **Permisos**: con el cajero intenta acciones de dueño (crear sucursal, cambiar tarifas, ver reportes de otras sucursales). Deben rechazarse.
13. **Bordes**: cantidades negativas o cero, montos con muchos decimales, textos enormes, ids inexistentes, cobrar dos veces la misma mesa al mismo tiempo (dos peticiones en paralelo), vender más stock del que hay.

## Entrega
Un informe en `qa/simulacion/<tu-sucursal>/informe.md` con:
- **Resumen**: qué pasos funcionaron y cuáles no (tabla paso → OK / FALLA / NO EXISTE).
- **Fallas**, de la más grave a la menor: qué hiciste (petición exacta), qué esperabas, qué pasó (código y cuerpo de la respuesta), y el archivo/línea del backend donde crees que está la causa.
- **Cuadre**: tus totales calculados vs. los del cierre y los reportes.
- No digas que algo funciona si no lo probaste. No hagas commits.
