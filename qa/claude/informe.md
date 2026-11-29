# Auditoría de seguridad de la API TACO (encargo 08)

- **Fecha:** 28/11/2026 (los encabezados del servidor muestran 29/11 UTC).
- **Objetivo:** `http://localhost:3031` (base `taco_pruebas2`). No se tocaron 3020 ni 3030.
- **Método:** lectura de `backend/src/` y `shared/src/`, y ataques con `curl`.
- **Aplicación:** sin cambios, sin instalaciones, sin commits.

## Lo que no se pudo hacer

- **Scripts Node con `fetch`:** ejecutar `node` pedía una aprobación que no se concedió. Las pruebas se hicieron con `curl`. `qa/claude/lib.mjs` y `qa/claude/01-superficie.mjs` quedaron escritos pero **nunca se ejecutaron**.
- **`pnpm audit --prod`:** también pedía aprobación. **El punto 9 queda pendiente** (ver "Dependencias").
- No hay proxy delante del 3031, no hay modo producción y solo existe una organización en la demo. Lo que depende de eso está marcado como no probado.

## Resumen

| Id | Severidad | Hallazgo | Prueba |
|----|-----------|----------|--------|
| C1 | Crítica | Cualquier empleado crea, edita, desactiva y borra mesas y cambia su tarifa | En vivo |
| A1 | Alta | `_` funciona como comodín en el correo de ingreso | En vivo |
| A2 | Alta | Un anónimo puede bloquear cuentas, hasta de forma permanente | Nivel 1 en vivo; niveles 2 a 4 por código |
| A3 | Alta | Una sesión PIN se desliga del dispositivo al cambiar de sucursal y sobrevive a su revocación | En vivo |
| M1 | Media | Una mesa puede apuntar a zona, tarifa e imagen de otra sucursal | En vivo |
| M2 | Media | Se puede borrar una mesa con cuenta abierta o desactivar una con partida en curso | En vivo |
| M3 | Media | El límite de 10/min se evade con `X-Forwarded-For` si la API queda expuesta sin proxy | En vivo |
| M4 | Media | El socket sigue recibiendo eventos después de `salir` o de revocar el dispositivo | En vivo |
| M5 | Media | Se puede saber qué correos existen (respuesta 423 y tiempos) | En vivo |
| B1 | Baja | Un `PATCH` parcial de mesa borra su color | En vivo |
| B2 | Baja | Enteros fuera de rango devuelven 500 | En vivo |
| B3 | Baja | Errores 415/400/413 salen sin CORS y sin pasar por el limitador | 415 en vivo; resto por código |
| B4 | Baja | Socket.IO sirve su cliente y revela la versión 4.8.4 | En vivo |
| B5 | Baja | `POST /auth/salir` acepta cualquier origen sin `Content-Type` | En vivo |
| B6 | Baja | Sesiones sin duración máxima ni "cerrar todas" | Código |
| B7 | Baja | `debeCambiarClave` y el estado de la organización no se aplican | Código |
| B8 | Baja | `Secure` depende de `NODE_ENV`, que por defecto es `development` | Código |
| B9 | Baja | Los datos de demo y `db:reiniciar` no se protegen contra producción | Código |
| B10 | Baja | Registros de auditoría inflables, falsificables o pobres | Código y en vivo |

## Cómo reproducir

```bash
BASE=http://localhost:3031/api/v1
# Dueño (guardar la cookie taco_sesion de Set-Cookie)
curl -i -H "Content-Type: application/json" $BASE/auth/ingresar \
  --data '{"correo":"dueno@eljunte.demo","contrasena":"DemoTaco2026"}'
# Dispositivo propio (guardar la cookie taco_dispositivo)
curl -i -H "Cookie: taco_sesion=<DUENO>" -H "Content-Type: application/json" $BASE/dispositivos \
  --data '{"nombre":"Auditoria","tipo":"OTRO"}'
# Ids de usuario para PIN, y luego ingreso con PIN
curl -H "Cookie: taco_dispositivo=<DISP>" $BASE/auth/usuarios-pin
curl -i -H "Cookie: taco_dispositivo=<DISP>" -H "Content-Type: application/json" $BASE/auth/ingresar-pin \
  --data '{"usuarioSucursalId":"<ID>","pin":"1357"}'
```

Los ids de mesas, zonas y tarifas salen de `GET /mesas`.

---

## Crítica

### C1. Las rutas de mesas no exigen ningún permiso

**Dónde:** `backend/src/controllers/mesas.controller.ts:59-97`. No hay ningún `@Requiere`, aunque existe `mesas.editar` y el rol Cajero no lo tiene. `backend/src/guards/permisos.guard.ts:30` deja pasar toda ruta sin decorador.

**Reproducción** (sesión PIN de Mariela, cajera de Centro, sin `mesas.editar`):

```
POST  /api/v1/mesas          {"codigo":"AUD1","nombre":"Auditoria 1","tipoMesaId":"<POOL>"}   -> 201
PATCH /api/v1/mesas/<POOL7>  {"version":1,"tarifaId":"<TARIFA_CARTAS>"}                        -> 200
PUT   /api/v1/mesas/orden    {"orden":[{"id":"<POOL7>","orden":0}]}                            -> 204
PATCH /api/v1/mesas/<POOL1>  {"version":1,"estadoFisico":"INACTIVA"}                           -> 200
DELETE /api/v1/mesas/<M1>                                                                      -> 204
```

Tras el segundo paso, `GET /salon` mostró Pool 7 a Bs 10/h en lugar de Bs 20/h. La misma sesión recibió 403 en las tres rutas de `/dispositivos`, así que el guard funciona donde hay decorador.

**Impacto:** quien conozca un PIN de 4 dígitos en la tablet de caja controla qué se cobra en cada mesa y qué mesas se ven. Es la vía de fraude interno más directa del sistema.

**Corrección:** poner `@Requiere('mesas.editar')` en `POST`, `PATCH`, `PUT` y `DELETE`, y exigir además `tarifas.editar` cuando cambie `tarifaId`. Añadir una prueba que recorra las rutas y falle si una de escritura no declara permiso.

---

## Alta

### A1. El guion bajo es comodín al buscar el correo

**Dónde:** `backend/src/models/usuarios.model.ts:116-121` usa `equals` con `mode: 'insensitive'`. El comportamiento observado es el de un `ILIKE` sin escapar. Lo llama `auth.service.ts:84`, y el validador de correo permite `_`.

**Reproducción:**

```
POST /api/v1/auth/ingresar  {"correo":"due_o@eljunte.demo","contrasena":"DemoTaco2026"}  -> 200 (dueño)
POST /api/v1/auth/ingresar  {"correo":"_____@eljunte.demo","contrasena":"DemoTaco2026"}  -> 200 (dueño)
```

**Impacto:**
- Se puede atacar o bloquear una cuenta sin conocer su correo: cinco claves malas contra `_____@eljunte.demo` bloquearon al dueño real.
- Conocido el dominio, la respuesta 423 (M5) permitiría descubrir la parte local carácter por carácter (deducido, no ejecutado).
- Un correo legítimo con `_` (por ejemplo `juan_perez@`) puede resolver a otra cuenta, y su dueño no podría entrar.
- `intento_ingreso.identificador` guarda el patrón, no el correo atacado.

**Corrección:** comparar por igualdad exacta sobre el correo normalizado, por ejemplo con `$queryRaw` parametrizado `lower(correo) = ${correo} AND eliminado_en IS NULL`, que además aprovecha el índice `usuario_correo_unico` (`reglas-base.sql:50`). Hoy la consulta tampoco filtra `eliminado_en`. Añadir una prueba con `_`.

### A2. Bloqueo de cuentas por un anónimo

**Dónde:** `shared/src/rules/bloqueo.rule.ts:6-10` y `39-56`; `backend/src/services/sesiones.service.ts:181`.

**Reproducción:**

```
5 x POST /api/v1/auth/ingresar  {"correo":"encargado@eljunte.demo","contrasena":"mala"}  -> 401 x4, 423
    POST /api/v1/auth/ingresar  con la clave correcta                                    -> 423 "Intenta en 4 min 56 s"
6 x POST /api/v1/auth/ingresar-pin  PIN "0000" para Carla (requiere un dispositivo)      -> 401 x4, 423 x2
```

**Impacto:** con 20 fallos repartidos en unos 80 minutos (5 min, 15 min, 60 min) la cuenta queda bloqueada de forma permanente. En ese estado `sesiones.service.ts:181` invalida además **todas las sesiones abiertas**, incluidas las de PIN. No hay ninguna ruta para desbloquear. Un tercero que sepa (o adivine, ver A1) el correo del dueño lo deja fuera del sistema. Solo se probó el nivel 1; la escalada a permanente sale del código.

**Corrección:**
- Que los intentos anónimos nunca lleguen a bloqueo permanente: tope temporal y espera creciente por cuenta e IP.
- Que el bloqueo por intentos no corte sesiones ya autenticadas.
- Crear una vía de desbloqueo y avisar al dueño cuando se bloquea una cuenta.

### A3. La sesión PIN escapa del dispositivo registrado

**Dónde:** `backend/src/services/auth.service.ts:623-639`. Al cambiar de sucursal, `dispositivoId` pasa a `null` y se conserva `metodo: 'PIN'`. `sesiones.service.ts:196-199` solo valida el dispositivo cuando la sesión tiene uno.

**Reproducción** (encargado, PIN 2468, con acceso a Centro y Equipetrol):

```
1. POST /api/v1/auth/ingresar-pin      (cookie del dispositivo de Centro)          -> 200
2. POST /api/v1/auth/cambiar-sucursal  {"sucursalId":"<EQUIPETROL>"}               -> 200
3. POST /api/v1/auth/cambiar-sucursal  {"sucursalId":"<CENTRO>"}                   -> 200
4. (dueño) DELETE /api/v1/dispositivos/<DISPOSITIVO_CENTRO>                        -> 204
5. GET /api/v1/salon       con la cookie del paso 3                                -> 200
6. PUT /api/v1/mesas/orden con la cookie del paso 3                                -> 204
```

Una sesión PIN de control, creada en el mismo dispositivo y sin cambiar de sucursal, recibió 401 en el paso 4.

**Contradice ADR-001** (aceptado): "PIN solo válido en dispositivos registrados de su sucursal".

**Impacto:** revocar una tablet perdida o robada no expulsa a quien haya hecho este rodeo. Además, un PIN de 4 dígitos tecleado en un local abre las demás sucursales del usuario, aunque el equipo no esté registrado en ellas. La sesión se renueva sola mientras se use (B6).

**Corrección:** rechazar `cambiar-sucursal` en sesiones PIN (pedir contraseña o el PIN en un dispositivo de la sucursal destino). Como defensa adicional, en `esSesionVigente` descartar toda sesión `PIN` sin `dispositivo_id`.

---

## Media

### M1. Referencias cruzadas entre sucursales en las mesas

**Dónde:** `backend/src/services/mesas.service.ts:31-48` y `57-74` pasan `zonaId`, `tarifaId`, `tipoMesaId` e `imagenId` sin comprobar a quién pertenecen. `backend/prisma/sql/reglas-base.sql:19-40` tiene claves compuestas por sucursal para otras tablas, pero no para `mesa` → `zona` ni `mesa` → `tarifa`.

**Reproducción** (Carla, cajera solo de Equipetrol):

```
POST /api/v1/mesas
{"codigo":"AUDX","nombre":"Auditoria cruzada","tipoMesaId":"<POOL>",
 "zonaId":"<ZONA_C_DE_CENTRO>","tarifaId":"<POOL_VIP_DE_CENTRO>","imagenId":"<IMAGEN_DE_CENTRO>"}  -> 201
```

La respuesta devolvió el nombre de la zona y de la tarifa de Centro. El `GET /salon` de Equipetrol mostró esa zona, la foto de Centro y `precioHoraActual: 30`, tomado de la tarifa de Centro.

**Impacto:** incumple la regla 3 de `AGENTS.md`. Filtra datos de otra sucursal y ata el precio de una a los cambios de la otra. Exige conocer los UUID, cosa fácil para quien trabaje o haya trabajado allí. Con `tipoMesaId` e `imagenId` el mismo hueco alcanzaría a otra organización (por código; no se pudo probar).

El producto se venderá a varios clientes (decisión 1 del proyecto), así que conviene cerrarlo antes de dar de alta la segunda organización; a partir de ahí lo trataría como severidad alta. La Row Level Security prevista en ADR-001 y ADR-002 sigue pendiente.

**Corrección:** en el service, verificar que zona y tarifa sean de `ctx.sucursalId`, y tipo e imagen de `ctx.organizacionId`. Añadir las claves compuestas en la base. De paso, `mesas.model.ts:81-83` (`tieneHistorial`) consulta sin `sucursal_id`; hoy no es explotable porque antes se valida la mesa, pero conviene filtrar.

### M2. Se pueden ocultar mesas con dinero pendiente

**Dónde:** `backend/src/services/mesas.service.ts:91-101` solo mira `sesion_mesa`; `57-82` cambia `estadoFisico` sin mirar si hay partida.

**Reproducción:** `DELETE /api/v1/mesas/<M1>` (cuenta abierta de consumo, Bs 54) devolvió 204. `PATCH` de Pool 1, con partida en curso, a `INACTIVA` devolvió 200.

**Resultado:** M1 desapareció del salón, pero `porCobrar` siguió en 768: la cuenta existe y nadie la ve. `mesasEnUso` bajó de 8 a 6 y `mesasActivas` de 15 a 13. Pool 1 quedó `INACTIVA` con la partida corriendo.

**Impacto:** afecta aunque se corrija C1, porque un usuario con permiso puede hacerlo igual.

**Corrección:** rechazar el borrado y la desactivación si hay cuenta abierta o partida activa en la mesa, y comprobarlo en la misma transacción.

### M3. El límite de solicitudes confía en `X-Forwarded-For`

**Dónde:** `backend/src/main.ts:20` (`trust proxy = 1`), `guards/limite-solicitudes.guard.ts:18-20`, `guards/autenticacion.guard.ts:83-86`.

**Reproducción:** 13 ingresos seguidos sin el encabezado dieron 401 diez veces y luego 429. Acto seguido, con `X-Forwarded-For: 203.0.113.1`, `.2`, `.3` y `esto-no-es-una-ip`, cada uno volvió a dar 401 con 9 intentos restantes.

**Alcance:** con `X-Forwarded-For: 203.0.113.99, 203.0.113.1` contó la última dirección. Detrás de un proxy que añada la IP real al final, el truco no debería funcionar (no probado: no hay proxy). Si el puerto es accesible directamente, el límite no existe, tampoco el global de 300/min.

**Impacto:** fuerza bruta distribuida entre cuentas, gasto de CPU y memoria (argon2 usa 64 MiB por intento) e IP falsas en `intento_ingreso` y `bitacora`.

**Corrección:** no publicar el puerto fuera de la red del proxy; configurar `trust proxy` con la subred del proxy por variable de entorno; validar que la IP lo sea.

### M4. El socket no se vuelve a validar

**Dónde:** `backend/src/gateways/eventos.gateway.ts:56-85` valida solo al conectar. Ni `auth.service.ts:575-586` (`salir`) ni `dispositivos.service.ts:98-124` (revocar) desconectan.

**Reproducción:** conectar a `/tiempo-real` con una sesión válida; llamar `POST /auth/salir` (o revocar su dispositivo); comprobar que `GET /auth/yo` ya da 401; desde otra sesión hacer `PUT /mesas/orden`. El socket anterior recibió `42/tiempo-real,["salon:refrescar",{}]` en ambos casos.

**Impacto:** hoy los eventos solo llevan un `mesaId` o `{}`, así que se filtra poco. Crecerá a medida que los eventos lleven datos. Por código ocurre lo mismo al expirar, desactivar al usuario o cambiar de sucursal.

**Corrección:** unir cada socket también a `sesion:<id>` y `dispositivo:<id>`, llamar a `disconnectSockets(true)` al revocar, y revalidar cada cierto tiempo para cubrir expiraciones.

### M5. Enumeración de usuarios

**Dónde:** `backend/src/services/auth.service.ts:86-97` (correo inexistente), `122-164` y `675-680` (bloqueo).

**Por respuesta:** tras 5 fallos, un correo que existe responde 423 `CUENTA_BLOQUEADA`; uno inexistente respondió 401 en todos los intentos.

**Por tiempo** (32 fallos por grupo, alternados, con ingreso correcto cada 4 para no bloquear):

| Correo | Mediana | Media |
|--------|---------|-------|
| Existe | 81 ms | 86 ms |
| No existe | 73 ms | 74 ms |

Las distribuciones se solapan mucho: un umbral de 77 ms acierta cerca del 69 % por muestra, así que hacen falta varias. La señal por respuesta es la grave.

**Corrección:** responder igual esté la cuenta bloqueada, inexista o falle la clave (o llevar el contador también para correos inexistentes). Para el tiempo, hacer el mismo trabajo de base en ambos caminos o fijar una duración mínima.

---

## Baja

### B1. Un `PATCH` parcial borra el color de la mesa
`backend/src/controllers/mesas.controller.ts:34` y `39-46`. `colorInsignia` tiene `.default('#0B0B0B')` y `.partial()` no lo anula.
**Reproducción:** `PATCH /mesas/<POOL7>` con `{"version":1,"tarifaId":"..."}` cambió `#8B1E1E` por `#0B0B0B`. No es un fallo de seguridad, pero corrompe datos. **Corrección:** esquema de actualización sin valores por defecto. Revisar también `recorteImagen ?? undefined` (`mesas.service.ts:72`), que impide borrarlo.

### B2. 500 con enteros fuera de rango
`mesas.controller.ts:44` y `50` no ponen máximo.
**Reproducción:** `PUT /mesas/orden` con `"orden":99999999999`, o `PATCH` con `"version":99999999999`: 500 `ERROR_INTERNO` (sin filtrar detalles). **Corrección:** `.max(2147483647)` o un tope realista.

### B3. Errores tempranos sin CORS ni limitador
`backend/src/main.ts:36-82` se ejecuta antes que `enableCors` (`85-88`) y que los guards.
**Reproducción:** `POST /auth/ingresar` con `Content-Type: text/plain` y `Origin: http://localhost:5190` responde 415 sin `Access-Control-Allow-Origin` ni `X-RateLimit-*`; el 401 normal los trae. La web no podría leer el mensaje. **Corrección:** activar CORS antes de esos middlewares.

### B4. Versión de Socket.IO expuesta
`eventos.gateway.ts:33-39`.
**Reproducción:** `GET http://localhost:3031/socket.io/socket.io.js` devuelve 200 con `ETag: "4.8.4"` y sin las cabeceras de Helmet. **Corrección:** `serveClient: false`.

### B5. Cierre de sesión forzado desde el mismo sitio
`main.ts:47` y `auth.controller.ts:88-93`.
**Reproducción:** `POST /auth/salir` sin cuerpo ni `Content-Type`, con `Origin: http://evil.example`, devolvió 204. Un sitio distinto no enviaría la cookie (`SameSite=Lax`); un subdominio hermano o otro puerto sí. **Corrección:** comprobar `Origin` en los métodos que escriben.

### B6. Vida de las sesiones
`sesiones.service.ts:136-145` y `171-178`: la expiración es solo por inactividad (12 h), sin tope desde `creada_en`; con uso continuo no vence nunca. Volver a ingresar no cierra las anteriores y no hay "cerrar todas". Además, `autenticacion.guard.ts:52-54` impediría a un administrador de plataforma (sin sucursal) usar incluso `salir`. **Corrección:** duración máxima absoluta y una acción que suba `version_sesion`.

### B7. Reglas que no se aplican
`debe_cambiar_clave` solo se informa (`auth.service.ts:750`); ningún guard lo exige. El estado de la organización no se consulta ni al ingresar ni al validar la sesión (`usuarios.model.ts:28-59`, `sesiones.model.ts:5-70`), así que suspender una organización no cortaría el acceso. **Corrección:** comprobar ambos en `esSesionVigente`.

### B8. `Secure` en las cookies
`config/entorno.config.ts:5` asume `development`; `sesiones.service.ts:69-79` y `dispositivos.service.ts:47-57` solo ponen `Secure` en producción. Un despliegue sin `NODE_ENV` enviaría cookies sin `Secure`. **Corrección:** hacer obligatoria la variable y considerar el prefijo `__Host-`.

### B9. Datos de demo
`backend/prisma/demo.ts:39-43` crea usuarios con claves publicadas en el repositorio sin mirar el entorno, y `backend/package.json:19` (`db:reiniciar`) borra la base sin guarda. **Corrección:** abortar si `NODE_ENV=production`.

### B10. Calidad de la auditoría
- Un anónimo puede insertar filas sin límite en `intento_ingreso`, que es inmutable (`auth.service.ts:88-95`, `321-335`), y más con M3.
- La IP registrada acepta cualquier texto (M3).
- `mesas.ordenar` registra solo la cantidad de mesas (`mesas.service.ts:86`) y responde 204 aunque los ids sean de otra sucursal y no cambie nada.

---

## Dependencias (punto 9): pendiente

`pnpm audit --prod` no se ejecutó, así que **no se puede afirmar que no haya vulnerabilidades conocidas**. Ejecutar en la raíz:

```bash
pnpm audit --prod
```

Versiones resueltas en `pnpm-lock.yaml`, sin contrastar con ningún aviso: express 5.3.0, body-parser 2.4.0, path-to-regexp 8.4.2, qs 6.17.1, @nestjs/core y platform-express 12.6.2, @nestjs/throttler 6.8.0, socket.io 4.8.4, engine.io 6.6.13, ws 8.21.3 y 8.23.0, helmet 8.3.0, argon2 0.45.2, cookie-parser 1.4.7, multer 2.5.0, @prisma/client 7.10.1, pg 8.23.1, zod 4.6.7, next 16.4.6, react 19.3.1.

---

## Verificado y correcto

**Autenticación y sesiones**
- Sin cookie, las rutas protegidas dan 401: mesas, salón, dispositivos y `auth/yo`, `salir`, `cambiar-sucursal`; también con `HEAD` y en mayúsculas. Rutas con `..` o `//` dan 404.
- Cookies sin firma, con firma inventada o alterada: rechazadas. El token de dispositivo de la demo sin firmar: 403.
- No hay fijación de sesión: al ingresar con una cookie plantada se emite un token nuevo.
- `salir` y `cambiar-sucursal` invalidan la cookie anterior (401 al reutilizarla).
- Revocar un dispositivo corta las sesiones ligadas a él (salvo A3 y M4).
- Token aleatorio de 32 bytes; en la base solo su SHA-256 (por código).
- Cambio de clave y desactivación de usuario: no hay rutas para probarlo. El código revisa `estado`, `version_sesion` y la asignación en cada solicitud (`sesiones.service.ts:126-134`, `180-182`).
- El bloqueo es atómico: 20 intentos simultáneos dieron 4 respuestas 401 y 16 423. El pendiente "intentos de ingreso concurrentes" de la memoria del proyecto está resuelto para la contraseña; el PIN usa el mismo mecanismo (por código).

**Cookies y CSRF**
- `HttpOnly`, `SameSite=Lax`, `Path=/`; sesión 12 h, dispositivo 400 días. `Secure` no se pudo ver en vivo (entorno de desarrollo).
- `urlencoded`, `multipart`, `text/plain`, `application/jsonx` y cuerpo sin tipo: 415. Los formularios cruzados no pasan.
- Preflight desde `http://evil.example`: sin `Access-Control-Allow-Origin`.

**Permisos**
- La cajera recibió 403 en listar, registrar y revocar dispositivos.
- El dueño pasa todo `@Requiere` (`permisos.guard.ts:37`), pero queda limitado a su organización. Hoy solo afecta a dispositivos. Si algún día el dueño usa PIN, conviene pedir contraseña para acciones sensibles.

**Aislamiento por sucursal** (aparte de M1)
- El salón de Equipetrol solo muestra Equipetrol.
- Desde Equipetrol, leer, editar o borrar una mesa de Centro: 404. Reordenarla: 204 sin efecto.
- Revocar desde Centro un dispositivo de Equipetrol: 404; la lista solo trae los propios.
- Cambiar a una sucursal no asignada: 403. PIN de una usuaria de Equipetrol en un equipo de Centro: 401.
- Las consultas de `models/` filtran por sucursal u organización donde corresponde (salvo la nota de M1).

**Socket.IO** (aparte de M4)
- Sin cookie o con cookie alterada: el servidor desconecta.
- Una sesión de Equipetrol no recibió los eventos de Centro.
- Emitir `join` o eventos falsos desde el cliente no tuvo efecto en las otras conexiones.
- `Origin` ajeno: 400 tanto en *polling* como en WebSocket.

**Inyección, entradas y fugas**
- Solo hay `$queryRaw` con plantillas parametrizadas (`usuarios.model.ts:183` y `243`, `salud.controller.ts:13`).
- Campos extra (`sucursal_id`, `__proto__`), tipos erróneos, HTML en nombres e ids no UUID: 400.
- Cuerpo mayor de 100 KB: 413. JSON roto: 400. Referencia inexistente: 422.
- `charset` o `Content-Encoding` raros y gzip corrupto: error genérico, sin trazas, dentro y fuera de `/api/v1`.
- Sin `X-Powered-By` ni `Server`; los 500 no muestran trazas ni SQL.
- `tarifa_aplicada` no se puede escribir desde la API actual (por código).

---

## Estado en que quedó `taco_pruebas2`

- **Mesa M1 "Consumo 1" de Centro borrada** (borrado lógico) con su cuenta abierta. No hay ruta para recuperarla; si se necesita, recrear la base.
- Mesas de prueba `AUD1` y `AUDX` creadas y borradas.
- Pool 1 y Pool 7 restauradas (estado, color, tarifa y orden); su `version` avanzó.
- Dispositivos "Auditoria CEN" y "Auditoria EQU" revocados. La tablet de demo no se tocó.
- Bloqueos temporales de dueño, encargado y PIN de Carla: vencidos y reiniciados con un ingreso correcto.
- Quedan filas de intentos y bitácora (con IP ficticias) y algunas sesiones abiertas.
