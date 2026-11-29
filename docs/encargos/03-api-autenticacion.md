# Encargo 03 — API: autenticación, sesiones, permisos y bloqueo progresivo

> Nota (2026-11-28): encargo histórico. Las rutas `apps/api`, `apps/web` y `packages/shared` pasaron a `backend/`, `frontend/` y `shared/` con carpetas por capa (ver README).

**Agente:** Antigravity (gemini-4-neon-high) · **Carpeta permitida:** solo `apps/api/src/modulos/auth/` (crear) y `packages/shared/src/esquemas/auth.ts` (crear). No toques `app.module.ts`, `package.json` ni el esquema Prisma; no instales nada.

Lee primero `AGENTS.md` y copia el patrón de capas de `apps/api/src/modulos/mesas/`. El esquema de datos está en `apps/api/prisma/schema.prisma` (modelos `Usuario`, `UsuarioSucursal`, `Rol`, `Permiso`, `RolPermiso`, `Sesion`, `IntentoIngreso`, `Dispositivo`, `Bitacora`). Las reglas de bloqueo ya existen en `packages/shared/src/reglas/bloqueo.ts`: úsalas, no las reescribas.

## Estructura

```
modulos/auth/
  controllers/auth.controller.ts
  services/auth.service.ts          ingreso con contraseña y con PIN, salida, "yo"
  services/sesiones.service.ts      crear, validar (deslizante), revocar
  models/usuarios.model.ts
  models/sesiones.model.ts
  models/intentos.model.ts
  guards/autenticacion.guard.ts     global: lee la cookie, valida la sesión y llena req.contexto
  guards/permisos.guard.ts          revisa @Requiere('codigo')
  decorators/publico.decorator.ts   @Publico() para rutas sin sesión
  decorators/requiere.decorator.ts  @Requiere('mesas.editar')
  auth.module.ts                    exporta los guards como APP_GUARD
```

## Endpoints (prefijo global `api/v1`)

| Método | Ruta | Descripción |
| --- | --- | --- |
| POST | `/auth/ingresar` | correo + contraseña (encargados, dueño, admin). Cuerpo opcional `sucursalId` |
| POST | `/auth/ingresar-pin` | `usuarioSucursalId` + `pin`. Solo desde un dispositivo registrado: cookie firmada `taco_dispositivo` con el token del dispositivo; se busca por `sha256(token)` en `dispositivo.hash_token` y debe ser de la misma sucursal |
| GET | `/auth/usuarios-pin` | lista de usuarios activos de la sucursal del dispositivo (nombre, iniciales, rol, color) para la pantalla de ingreso; sin datos sensibles |
| POST | `/auth/salir` | revoca la sesión actual |
| GET | `/auth/yo` | usuario, sucursal, rol y permisos efectivos |
| POST | `/auth/cambiar-sucursal` | si el usuario tiene acceso a otra sucursal, crea la sesión en esa |

## Reglas de seguridad (obligatorias)

1. Hash de contraseña y PIN con **argon2id** (`argon2`).
2. Token de sesión: 32 bytes aleatorios (`crypto.randomBytes`) en cookie `taco_sesion` **httpOnly, firmada, `sameSite: 'lax'`, `secure` en producción, `path: '/'`**. En la base solo se guarda `sha256(token)`.
3. Sesión deslizante: expira tras `MINUTOS_SESION` sin actividad; actualizar `ultima_actividad_en` como máximo una vez por minuto. Invalidar si `sesion.version_sesion !== usuario.version_sesion`, si el usuario está inactivo o si la sesión fue revocada.
4. **Bloqueo progresivo** con `registrarIntentoFallido`/`verificarBloqueo` de `@taco/shared`: para contraseña sobre `usuario`; para PIN sobre `usuario_sucursal` (`intentos_pin`, `nivel_bloqueo_pin`, `pin_bloqueado_hasta`). Al llegar al nivel permanente se marca `bloqueo_permanente` (o equivalente para PIN) y solo un administrador lo libera.
5. Mensaje genérico `Credenciales incorrectas.` si el usuario no existe o la clave es mala; si el usuario no existe, igual ejecutar un `argon2.verify` contra un hash falso para no delatar por tiempo.
6. Mensaje de bloqueo: `Cuenta bloqueada. Intenta en {textoTiempoRestante}.` con código `CUENTA_BLOQUEADA` y estado 423.
7. Registrar **cada intento** en `intento_ingreso` (éxito o fallo, motivo, ip, agente) y en la bitácora: `ingreso`, `ingreso_fallido`, `bloqueo`, `salida`.
8. El guard llena `req.contexto` (ver `common/contexto/contexto-solicitud.ts`) con `usuarioId`, `organizacionId`, `sucursalId`, `sesionId`, `dispositivoId`, `permisos` (código → valor, desde `rol_permiso`), `ip` y `agenteUsuario`. Las rutas con `@Publico()` no exigen sesión.
9. `permisos.guard`: si la ruta tiene `@Requiere(codigo)` y el permiso no está o vale `false`, devolver 403 `SIN_PERMISO`. El propietario (`es_propietario`) pasa siempre.
10. Errores con `ErrorNegocio` (ver `common/errores/error-negocio.ts`). Nunca devolver hashes, tokens ni datos de otras sucursales.

## Esquemas Zod

En `packages/shared/src/esquemas/auth.ts`: `ingresarSchema`, `ingresarPinSchema`, `cambiarSucursalSchema` y el tipo `UsuarioActual` que devuelve `/auth/yo`. No edites `index.ts` de shared; el orquestador lo exporta.

## Terminado cuando

`pnpm --filter @taco/api typecheck` pasa (si falta que shared exporte tus esquemas, impórtalos con ruta relativa temporal y avísalo). Agrega pruebas Vitest de `auth.service` con dependencias simuladas en `modulos/auth/services/auth.service.test.ts` (ingreso correcto, clave mala, quinto fallo bloquea, usuario inexistente, sesión vencida). Responde con la lista de archivos y decisiones tomadas.
