# Encargo 07 — Pruebas de robustez y de carga de nuestra propia API (Grok)

**Agente:** Cursor con `grok-4.7-high` · **Carpeta permitida para escribir:** solo `qa/grok/` (créala). No modifiques código de la aplicación: solo pruebas y reportas. Es el sistema del propio usuario, en su PC, sobre una base de datos de pruebas desechable.

**Servidor bajo prueba:** API de pruebas en `http://localhost:3030/api/v1` (base `taco_pruebas`, desechable). **No uses el puerto 3020** (es la demo del usuario) ni el 3031 (lo usa otro auditor).

Lee `README.md`, `AGENTS.md`, `shared/src/schemas/*.ts` (lo que debe validar la API) y `backend/src/controllers/*.ts` (rutas). Usuarios de demo y PIN: encabezado de `backend/prisma/demo.ts`. Token del dispositivo de demo: `DEMO-TABLET-CENTRO-0001` (la API espera la cookie firmada; para probar PIN regístrate un dispositivo nuevo con `POST /dispositivos` logueado como dueño).

## Qué hacer

Escribe scripts Node (`qa/grok/*.mjs`, solo `fetch` nativo, sin instalar nada) y ejecútalos. **Cientos de solicitudes**. Mide y anota todo.

1. **Validación / fuzzing** de cada ruta con cuerpo (`/auth/ingresar`, `/auth/ingresar-pin`, `/auth/cambiar-sucursal`, `/mesas` POST/PATCH/PUT orden, `/dispositivos`): tipos equivocados (número en vez de texto y al revés, null, arrays, objetos), campos de más, campos faltantes, textos de 10 000 caracteres, cuerpo de 1 MB, JSON roto, `Content-Type` incorrecto, Unicode raro (emojis, RTL, NUL), textos con comillas y punto y coma, textos con etiquetas HTML, ids con `../`, UUID inválidos, números negativos/enormes/NaN/Infinity, códigos con espacios. Esperado: siempre 4xx con `{ codigo, mensaje }` en español; **nunca 500**, nunca stack, SQL ni rutas internas.
2. **Límite de intentos de ingreso:** 50 ingresos con contraseña equivocada para el usuario dueño de demo y 50 con PIN equivocado. Esperado: 429 tras 10/min por IP y bloqueo progresivo (5 fallos ⇒ 5 min). Verifica que la cuenta queda bloqueada aunque los intentos sean **simultáneos** (`Promise.all`).
3. **Aislamiento:** con la sesión del encargado (Centro y Equipetrol) y la de la cajera, intenta leer/editar mesas de otra sucursal y de otra organización (crea ids aleatorios), cambiar de sucursal a una sin acceso, usar una cookie de sesión alterada o de otro usuario, usar la sesión después de `/auth/salir`.
4. **Permisos:** la cajera no debe poder crear/editar/eliminar mesas ni registrar dispositivos.
5. **Concurrencia:** 20 `PATCH /mesas/:id` simultáneos con la misma `version` ⇒ solo 1 éxito, el resto 409.
6. **Carga:** 500 `GET /salon` con 50 en paralelo y 200 `GET /mesas`; reporta p50, p95, p99, máximos y errores. (El límite global es 300/min por IP: si te frena, repórtalo y mide igual el tiempo de las que pasan.)
7. **Cabeceras:** verifica CSP, `X-Content-Type-Options`, ausencia de `X-Powered-By`, cookies `HttpOnly`/`SameSite`.

## Entregable

`qa/grok/informe.md`: tabla de pruebas (qué, cuántas solicitudes, esperado, obtenido, ✔/✘), hallazgos ordenados por severidad con la solicitud exacta para reproducirlos, y métricas de carga. Sé honesto: si algo no pudiste probar, dilo.
