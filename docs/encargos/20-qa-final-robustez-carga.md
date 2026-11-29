# Encargo 20 — QA final: validaciones, flujos de negocio y rendimiento

**Agente:** Grok (Cursor) · **Escribir solo en:** `qa/grok-final/`. No modifiques la aplicación.

**Objetivo:** API de pruebas `http://localhost:3030/api/v1` (base `taco_qa1`, desechable). **Nunca uses 3020 ni 3031.** Credenciales: `admin@gmail.com` / `admin123454321` (dueño) y las del encabezado de `backend/prisma/demo.ts`. Para PIN, registra un dispositivo con `POST /dispositivos` y usa su cookie.

Escribe scripts Node (`fetch`, sin instalar nada) en `qa/grok-final/` y ejecútalos.

## Qué probar

1. **Todas las rutas** (lee `backend/src/controllers/`): para cada una, cuerpo válido, cuerpo vacío, tipos equivocados, strings de 10 000 caracteres, números negativos, `NaN`, decimales con 3 cifras, fechas inválidas, UUID mal formados, campos extra, textos con comillas, punto y coma y etiquetas HTML. Esperado: 400 con mensaje en español, nunca 500.
2. **Flujo completo de negocio** muchas veces: abrir mesa → agregar productos (incluido un combo) → descuento → cobro mixto (efectivo + QR) → confirmar QR → ticket; abrir → anular; fiado → cobrar fiado; reserva → abrir mesa reservada; sangría → reporte X → arqueo → cierre (cobra primero todas las cuentas de esa sucursal). Verifica stock, totales y efectivo esperado tras cada paso.
3. **Concurrencia**: 20 cobros simultáneos de la misma cuenta con la misma clave de idempotencia (uno solo), 20 aperturas simultáneas de la misma mesa (una sola), 20 agregados simultáneos de un producto con stock 5 (nunca negativo), dos turnos abiertos a la vez (uno solo).
4. **Carga**: 500 solicitudes de `GET /salon` con 20 en paralelo y 200 operaciones de escritura mezcladas; mide p50/p95/p99 y errores. El límite de 10/min en ingreso debe responder 429.
5. **Permisos**: con sesión PIN de cajera, intenta cada ruta de escritura de configuración, reportes, usuarios, anular, descuento, aprobar diferencia: todas 403.

## Entregable

`qa/grok-final/informe.md`: tabla de rutas probadas con resultado, hallazgos por severidad (archivo:línea, solicitud exacta, esperado vs obtenido), tiempos de carga y lo que está bien. No hagas commits.
