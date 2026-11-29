# Encargo 05 — Backend: salón en vivo, dispositivos, validación estricta y blindaje

**Agente:** Antigravity (gemini-4-neon-high) · **Carpeta permitida:** solo `backend/src/` y `backend/test/`. No toques `shared/`, `prisma/` ni `package.json`. Ya están instalados `@nestjs/throttler` y todo lo demás.

Lee `AGENTS.md` y `README.md` (estructura por capas: `controllers/`, `services/`, `models/`, `modules/`, `decorators/`, `guards/`…). Copia el estilo de `mesas` y `auth`. Base de datos de desarrollo con datos reales de demo: `backend/.env` (no lo imprimas ni lo copies).

## 1. GET /api/v1/salon

Contrato exacto en `shared/src/schemas/salon.schema.ts` (`ResumenSalon`). Archivos: `controllers/salon.controller.ts`, `services/salon.service.ts`, `models/salon.model.ts`, `modules/salon.module.ts`.

- Mesas de la sucursal de la sesión (sin `eliminado_en`), con tipo, zona, imagen (`archivo.ruta`), su partida en curso (`sesion_mesa` EN_JUEGO o PAUSADA con pausas, `tarifa_aplicada`, consumo = suma de `item_cuenta` ACTIVO tipo PRODUCTO de la cuenta, cliente) y la próxima reserva de hoy.
- `estado`: INACTIVA/MANTENIMIENTO por `estado_fisico`; PAUSADA si hay pausa abierta; EXCEDIDA si FIJO/PREPAGO y ya pasó lo contratado; OCUPADA si hay partida o una cuenta abierta de mesa de consumo; RESERVADA si hay reserva dentro de los próximos 60 min; si no, LIBRE.
- `precioHoraActual`: precio de la franja vigente de la tarifa de la mesa (usa la zona horaria de la sucursal).
- `metricas.porCobrar` = suma de saldos de cuentas ABIERTA de la sucursal (tiempo calculado con `calcularCobroTiempo` de `@taco/shared` + consumo). `mesasEnUso`, `mesasActivas`.
- Debe resolverse con **pocas consultas** (no una por mesa): mide y deja un comentario con cuántas consultas hace.

## 2. Dispositivos

`controllers/dispositivos.controller.ts` etc.:
- `POST /dispositivos` (requiere `@Requiere('dispositivos.gestionar')`, el propietario pasa siempre): `{ nombre, tipo }` → crea el dispositivo en la sucursal de la sesión con un token aleatorio de 32 bytes (se guarda solo su sha256) y deja la cookie firmada `taco_dispositivo` (httpOnly, sameSite lax, secure en producción, 400 días).
- `GET /dispositivos` y `DELETE /dispositivos/:id` (revoca: `estado = INACTIVO`). Todo a la bitácora.

## 3. Tiempo real autenticado

`gateways/eventos.gateway.ts`: al conectar, leer la cookie firmada `taco_sesion` del handshake (usa `cookie-parser` `signedCookie` con `SECRETO_COOKIES`), validar con `SesionesService.validar` y unir el socket a la sala de su sucursal; si no es válida, desconectar. Emitir `salon:mesa` cuando cambie una mesa (ya lo hace `mesas.service`, renómbralo a las constantes `EVENTOS_SALON` de shared). CORS del socket = `ORIGENES_PERMITIDOS`, no `origin: true`.

## 4. Validación estricta

- Todos los esquemas que reciba un controller deben rechazar campos desconocidos (`.strict()` o equivalente) y usar los validadores de `shared/src/schemas/campos.schema.ts`. Si un esquema de shared necesita cambiar, **no lo edites**: anótalo en tu respuesta y el orquestador lo hace.
- Límite de tamaño del cuerpo: 100 KB (`app.use(json({ limit: '100kb' }))`); rechazar `Content-Type` que no sea JSON en POST/PATCH/PUT.
- Parámetros `:id` siempre `ParseUUIDPipe`.

## 5. Blindaje

- **Límite de solicitudes** con `@nestjs/throttler`: global 300/min por IP; `/auth/ingresar` y `/auth/ingresar-pin` 10/min por IP. Responder 429 con el formato `{ codigo: 'DEMASIADOS_INTENTOS', mensaje }`.
- **Intentos de ingreso concurrentes:** hoy el contador de intentos fallidos se lee y se escribe sin bloqueo (un ataque en paralelo gana intentos extra). Hazlo atómico: dentro de una transacción, `SELECT ... FOR UPDATE` del usuario (o de `usuario_sucursal` para PIN) antes de evaluar y registrar el fallo.
- `helmet` con CSP estricta para la API (`default-src 'none'`), `x-powered-by` apagado, `trust proxy` ya está.
- Nunca devolver stack ni SQL (ya lo hace `filters/errores.filter.ts`; verifica que los errores de Prisma P2002/P2003/P2025 se traduzcan a 409/422/404 con mensajes en español).

## 6. Pruebas

En `backend/test/`: pruebas de `salon.service` (estados), del bloqueo concurrente (20 intentos simultáneos con clave mala ⇒ el usuario termina bloqueado y nunca hay más de 5 fallos por nivel) y del throttler.

## Terminado cuando

`pnpm --filter @taco/backend typecheck` y `pnpm --filter @taco/backend test` pasan. Responde en español con archivos creados, decisiones y lo que necesites que cambie el orquestador.
