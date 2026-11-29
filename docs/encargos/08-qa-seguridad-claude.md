# Encargo 08 — Auditoría de seguridad (código + ataques dirigidos)

**Agente:** Claude CLI (sonnet) · **Escribir solo en:** `qa/claude/`. No modifiques la aplicación.

**Objetivo:** API de pruebas en `http://localhost:3031/api/v1` (base `taco_pruebas2`, desechable). **No uses 3020 ni 3030.** Socket.IO en `http://localhost:3031/tiempo-real`.

Lee `README.md`, `AGENTS.md`, todo `backend/src/` y `shared/src/`. Credenciales de demo en el encabezado de `backend/prisma/demo.ts`.

## Revisa (lectura de código) y confirma con ataques reales (scripts Node con `fetch`, sin instalar nada)

1. Autenticación: ¿hay forma de saltarse `AutenticacionGuard` o `PermisosGuard`? ¿Rutas sin `@Requiere` que deberían tenerlo? ¿El dueño "pasa siempre" en algo peligroso? ¿Fijación de sesión, sesión que sobrevive a `salir`, a cambio de clave o a desactivar el usuario?
2. Cookies: firma, `HttpOnly`, `SameSite`, `Secure` en producción, duración. ¿CSRF posible con `SameSite=Lax` en POST JSON? (comprueba que la API rechaza `Content-Type` no JSON, lo que impide formularios cruzados).
3. Socket.IO: conectar sin cookie, con cookie de otra sucursal, con cookie alterada; ¿se puede escuchar la sala de otra sucursal o emitir eventos?
4. Aislamiento por sucursal en cada `model` (¿alguna consulta sin `sucursal_id`?). `/salon` con sesión de Equipetrol no debe mostrar Centro.
5. Bloqueo progresivo y límite de solicitudes: ¿se puede evadir el 10/min con `X-Forwarded-For` falso? (`trust proxy` está en 1).
6. Enumeración de usuarios por mensajes o tiempos de respuesta (mide 30 intentos con correo existente vs inexistente).
7. Inyección: `$queryRaw` o concatenaciones; JSON en `tarifa_aplicada`; tamaño de cuerpos.
8. Fugas de información: errores 500, stack, versiones, `X-Powered-By`.
9. Dependencias: ejecuta `pnpm audit --prod` en la raíz y resume.

## Entregable

`qa/claude/informe.md`: hallazgos por severidad (crítica, alta, media, baja), cada uno con archivo:línea, cómo se reproduce (solicitud exacta), impacto y corrección propuesta. Lista también lo que verificaste y está bien.
