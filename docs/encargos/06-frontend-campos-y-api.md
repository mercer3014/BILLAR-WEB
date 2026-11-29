# Encargo 06 — Frontend: campos validados, conexión real con la API y salón en vivo

**Agente:** Cursor (composer-2.5) · **Carpeta permitida:** solo `frontend/`. No instales nada (ya están `@tanstack/react-query`, `socket.io-client`, `react-hook-form`, `@hookform/resolvers`, `zod`). Lee `AGENTS.md` y la estructura del `README.md`.

La API corre en `http://localhost:3020/api/v1` (cookies httpOnly; usa `credentials: 'include'`). Datos de demo y credenciales: encabezado de `backend/prisma/demo.ts`.

## 1. Campos con validación al teclear

En `components/ui/campos/` crea campos sobre `Campo` usando `CAMPOS` y `filtrarCampo` de `@taco/shared` (`shared/src/schemas/campos.schema.ts`):

| Componente | Tipo | Teclado |
| --- | --- | --- |
| `CampoNombre` | nombrePersona | texto, `autoCapitalize="words"` |
| `CampoTexto` | nombreCosa / textoLibre (prop) | texto |
| `CampoCodigo` | codigo (en mayúsculas) | texto |
| `CampoEntero` | entero | `inputMode="numeric"`, `pattern="[0-9]*"` |
| `CampoMonto` | monto (muestra `1.234,50`, guarda número) | `inputMode="decimal"` |
| `CampoTelefono` | telefono | `inputMode="tel"`, `type="tel"`, `autoComplete="tel"` |
| `CampoDocumento` | documento + complemento opcional | `inputMode="numeric"` |
| `CampoCorreo` | correo | `type="email"`, `inputMode="email"`, `autoComplete="email"` |
| `CampoClave` | contraseña con botón mostrar/ocultar accesible | `autoComplete="current-password"` |
| `CampoPin` | pin (casillas, también teclado físico) | `inputMode="numeric"`, `autoComplete="one-time-code"` |

Reglas: lo que no está permitido **no se escribe** (filtrar en `onChange` y en pegado, sin mover el cursor de forma rara); `maxLength` del tipo; `aria-invalid` + mensaje con `aria-describedby`; nunca `type="number"` (permite "e", "+" y la rueda del mouse cambia valores). Agrega `frontend/src/hooks/use-campo.ts` si lo necesitas.

## 2. Cliente de la API

- `services/api.ts`: `fetch` con `credentials: 'include'`, JSON, y convierte errores a `ErrorApi` (`{ codigo, mensaje, detalles }`). Un 401 redirige a `/ingreso`.
- `services/auth.service.ts` (ingresar, ingresarPin, usuariosPin, yo, salir, cambiarSucursal) y `services/salon.service.ts` (GET `/salon`) y `services/dispositivos.service.ts` (POST `/dispositivos`).
- `components/providers/proveedor-consultas.tsx` con TanStack Query en `app/layout.tsx`.
- URL base desde `NEXT_PUBLIC_API_URL` (crea `frontend/.env.example`; por defecto `http://localhost:3020/api/v1`).

## 3. Ingreso real (`views/pantalla-ingreso.tsx`)

- Al abrir: pedir `GET /auth/usuarios-pin`. Si responde, mostrar los usuarios de la sucursal del equipo y el PIN. Si responde 403 `DISPOSITIVO_NO_REGISTRADO`, mostrar el modo **correo y contraseña** (con `CampoCorreo` y `CampoClave`) y un texto corto: "Este equipo no está registrado para ingresar con PIN".
- Enlace para cambiar entre ambos modos.
- Errores (credenciales, bloqueo con tiempo restante, 429) en `avisar()` del `Dialogo` centrado, nunca toasts.
- Al ingresar: ir a `/salon`. Quita las sucursales y usuarios de ejemplo de esta pantalla.

## 4. Sesión y estructura

- `app/(operacion)/layout.tsx`: consulta `/auth/yo`; si falla, `/ingreso`. Barra superior con la sucursal real, nombre/iniciales del usuario real y "Salir" (llama `/auth/salir`).
- Si el usuario es propietario o tiene `dispositivos.gestionar`, en el menú del usuario: "Registrar este equipo para PIN" (pide nombre con `CampoTexto`, confirma con `confirmar()`).

## 5. Salón real (`views/pantalla-salon.tsx`)

- Datos de `GET /salon` (`ResumenSalon` en `@taco/shared`). Corrige la hora con `ahoraServidor`. Cronómetro y monto con `calcularCobroTiempo` (tiempo) + `partida.consumo`.
- Socket.IO a `http://localhost:3020/tiempo-real` (`withCredentials: true`): ante `salon:mesa` o `salon:refrescar`, invalidar la consulta. Si el socket se cae, volver a pedir cada 30 s y mostrar un indicador discreto "Sin conexión en vivo".
- Estados de carga (esqueleto), vacío y error (con botón Reintentar).
- `mocks/salon.mock.ts` deja de usarse en la pantalla (consérvalo para pruebas).
- Métricas de la barra superior desde `metricas`.

## Terminado cuando

`pnpm --filter @taco/frontend typecheck`, `lint` y `build` pasan. Responde en español con archivos creados y cualquier cosa que necesites del backend.
