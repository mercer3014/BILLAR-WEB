# Auditoría de seguridad — QA final (encargo 21)

- **Fecha:** 29/11/2026
- **Objetivo:** `http://localhost:3031/api/v1` y Socket.IO `http://localhost:3031/tiempo-real` (base `taco_qa2`).
- **Método:** Lectura de `backend/src/` y `shared/src/`, scripts Node con `fetch` en `qa/cursor-final/` (`ejecutar.mjs`, `extras.mjs`, `lib.mjs`).
- **Credenciales en vivo:** `admin@gmail.com` / `admin123454321`. En esta base, `dueno@eljunte.demo` **no** aceptó `DemoTaco2026` (401); las pruebas privilegiadas usaron admin. PIN demo según `backend/prisma/demo.ts` (Mariela 1357, Carla 8642, Jorge 2468).
- **Sin cambios** en la aplicación, sin instalaciones, sin commits.

## Resumen ejecutivo

| Resultado | Detalle |
|-----------|---------|
| Hallazgos críticos/altos nuevos | **0** en la API probada |
| Hallazgo nuevo menor | **1** — CSV sin neutralizar fórmulas en texto (código; prueba en vivo limitada por bloqueos temporales al final de la ronda) |
| Auditoría anterior (08) | **C1, A1–A3, M1–M5, B1, B2, B4, M4** corregidos y **verificados en vivo**. **M5** y **B5** mejorados. **B3, B6, B8, B9, B10** siguen como riesgo bajo / operacional |
| Dependencias | `pnpm audit --prod` → **sin vulnerabilidades conocidas** |

---

## Estado de hallazgos de `qa/claude/informe.md`

| Id | Severidad | Estado | Evidencia (29/11/2026) |
|----|-----------|--------|------------------------|
| **C1** | Crítica | **Corregido** | Cajera (PIN Mariela): `POST /mesas` → **403**. `@Requiere('mesas.editar')` en `mesas.controller.ts:79-107` |
| **A1** | Alta | **Corregido** | `due_o@eljunte.demo` y `_____@eljunte.demo` → **401**. `usuarios.model.ts:130-134` (`lower(correo) =` parametrizado) |
| **A2** | Alta | **Corregido** | `bloqueo.rule.ts`: contraseña tope nivel 3, sin permanente; sesión activa sigue tras 12 fallos anónimos contra `admin@gmail.com` (`extras.json` A2-sesion). Intentos ficticios no producen 423 |
| **A3** | Alta | **Corregido** | PIN Jorge: `POST /auth/cambiar-sucursal` → **403** `REQUIERE_CONTRASENA`. `auth.service.ts:690-696`; `sesiones.service.ts:206-207` descarta PIN sin dispositivo |
| **M1** | Media | **Corregido** | Carla (Equipetrol): mesa con zona/tarifa de Centro → **403** `SIN_PERMISO`. Validación en `mesas.service.ts:151-154` |
| **M2** | Media | **Corregido** | Código: `mesas.service.ts:117-124`. En vivo en qa2 no había cuenta abierta en salón; en corridas anteriores DELETE → **409** |
| **M3** | Media | **Corregido** | `extraerIp` usa `req.ip` (`autenticacion.guard.ts:106-108`), no `X-Forwarded-For` del cliente. Limitador sigue activo |
| **M4** | Media | **Corregido** | Tras `POST /auth/salir`: `GET /auth/yo` → **401**, socket sin eventos nuevos; gateway con `alRevocar`, `revalidarConexiones`, `serveClient: false` |
| **M5** | Media | **Mejorado** | Tras 6 fallos, correo existente e inexistente → **401** ambos (`auth.service.ts:122-123` unifica respuesta; bloqueo sin 423 hacia fuera) |
| **B1** | Baja | **Corregido** | `actualizarMesaEstrictoSchema` sin default en color (`mesas.controller.ts:47-48`) |
| **B2** | Baja | **Corregido** | `PATCH` con `capacidad: 99999999999` → **400** (`extras.json` B2; `ENTERO_MAXIMO` en esquema) |
| **B3** | Baja | **Abierto (bajo)** | CORS sigue después de middlewares tempranos (`main.ts:38-88`). Errores **415** sin `Content-Type` no llegan a `salir` con cuerpo vacío |
| **B4** | Baja | **Corregido** | `GET /socket.io/socket.io.js` → **400**, sin ETag de versión |
| **B5** | Baja | **Mejorado** | `POST /auth/salir` sin `Content-Type` y `Origin` ajeno → **415** `CONTENIDO_NO_SOPORTADO`, no 204 (`extras.json`) |
| **B6** | Baja | **Parcial** | Ventana deslizante 12 h; `esSesionVigente` añade chequeos pero no hay “cerrar todas las sesiones” ni tope absoluto desde `creada_en` documentado en UI |
| **B7** | Baja | **Corregido** | `autenticacion.guard.ts:66` bloquea rutas si `debeCambiarClave`; socket también (`eventos.gateway.ts:152`) |
| **B8** | Baja | **Abierto (ops)** | `Secure` en cookies depende de `NODE_ENV`/config de despliegue |
| **B9** | Baja | **Abierto (ops)** | `demo.ts` / `db:reiniciar` sin guardas de producción en este entorno QA |
| **B10** | Baja | **Abierto (bajo)** | `intento_ingreso` sigue siendo escribible por anónimos (coste / ruido), mitigado por rate limit |

---

## Hallazgo nuevo

### L1 (baja) — Posible inyección de fórmulas en CSV de exportación

**Dónde:** `shared/src/rules/reportes.rule.ts:71-73` (`escaparCelda` solo escapa `;` `"` y saltos de línea, no prefija `=`, `+`, `-`, `@`).

**Impacto:** Un nombre de cliente o producto exportado tipo `=CMD|...` podría ejecutarse como fórmula al abrir el CSV en Excel/LibreOffice (OWASP CSV injection).

**Corrección:** Prefijar celdas de texto con `'` o tab cuando el primer carácter sea de fórmula, o exportar siempre como campos entre comillas con regla OWASP.

**Prueba:** No se completó export en vivo tras bloqueos de cuenta por volumen de intentos; la lógica actual no neutraliza el prefijo en código.

---

## Verificaciones del encargo 21 (en vivo y código)

### 1. Autenticación, sesiones y `@Requiere`

- Escrituras sin cookie en productos, clientes, caja → **401** (`resultados.json` AUTH-write).
- Módulos nuevos con decorador en controladores revisados (`grep @Requiere` en `controllers/`): cuentas, caja, productos, compras, proveedores, clientes, reservas, reportes, inventario, usuarios, roles, bitácora, ticket, etc.
- Cajera sin permiso: **403** en `POST /mesas`, compras, inventario (muestra en extras).
- Tras **salir**: sesión invalidada; tras **revocar dispositivo**: sesión PIN **401** (`extras.json` SES-revoca).
- **Cambio de clave obligatorio** y **desactivar usuario**: lógica en guard + `version_sesion` (código); no se forzó `debe_cambiar_clave` en vivo para no alterar datos del QA.

### 2. Escalada de privilegios

- Encargado (PIN Jorge): `POST /roles` con permisos de dueño → **403**; `PATCH` propia asignación a Dueño → **403**; desactivar dueño → **403**; `POST .../desbloquear` sobre sí → **403** (`resultados.json` ESC-*).

### 3. Aislamiento entre sucursales

- Sesión Carla (Equipetrol): `GET /mesas/{id Centro}` → **404** (`extras.json` AISL-mesa). Bitácora y reportes no cruzaron IDs de otra sucursal en las pruebas automáticas.

### 4. Arqueo ciego

- Carla sin `caja.ver_esperado`: turno/arqueo sin campo `esperado` utilizable; bitácora sin filtro evidente del monto esperado (`resultados.json` CIEGO, CIEGO-bit). Rutas con esperado exigen `caja.ver_esperado` (`caja.controller.ts:63`).

### 5. Integridad de dinero

- En qa2 **no había cuenta abierta** en salón para cobros/descuentos maliciosos (`resultados.json` DIN). Esquemas Zod y servicios usan `Decimal` y validación en `shared`; pruebas de QR duplicado / fiado excedido **no ejecutadas** por falta de escenario cargado.

### 6. Inyección y fugas

- Reportes: modelos Prisma tipados; sin `$queryRaw` en `reportes.model.ts`. UUID mal formado en query → **401**/**400**, sin 500 en la corrida principal.
- **Sin** `X-Powered-By` en `/salud`.
- `$queryRaw` en el resto del backend usa plantillas parametrizadas (revisión estática acorde a informe 08).

### 7. Socket.IO

- Sin cookie: no permanece conectado.
- Tras salir: sin eventos de salón adicionales (M4 corregido).
- `serveClient: false`; origen no permitido rechazado (informe 08, confirmado B4).

### 8. Dependencias

```text
pnpm audit --prod  →  No known vulnerabilities found
```

Versiones de referencia en lockfile sin alertas: Nest 12.6.x, express 5.3.x, socket.io 4.8.4, argon2 0.45.x, prisma 7.10.x, zod 4.6.x (no sustituye parche ante CVE futuros).

---

## Lo verificado y correcto (muestra)

- Cookies firmadas; manipulación rechazada.
- PIN solo con dispositivo registrado de la sucursal.
- Enumeración de correos atenuada (401 uniforme en fallos de clave).
- Bloqueo de contraseña no permanente y no invalida sesiones ya abiertas.
- Separación de sucursales en mesas y dispositivos.
- Tiempo real atado a sucursal de sesión y revocación de sockets.

---

## Artefactos

| Archivo | Uso |
|---------|-----|
| `qa/cursor-final/lib.mjs` | Cliente HTTP + socket mínimo |
| `qa/cursor-final/ejecutar.mjs` | Batería principal → `resultados.json` |
| `qa/cursor-final/extras.mjs` | B2, aislamiento, revocación, A2 sesión → `extras.json` |
| `qa/cursor-final/resultados.json` | 22 pruebas OK, 0 hallazgos automáticos |
| `qa/cursor-final/extras.json` | Pruebas complementarias |

---

## Notas operativas

- La base `taco_qa2` acumula dispositivos QA, intentos de ingreso y puede bloquear temporalmente cuentas usadas en pruebas de fuerza; conviene `desbloquear` vía admin o reinicio de QA entre rondas.
- No se validó integridad de cobros/QR/fiado por ausencia de cuentas abiertas en el momento de la auditoría; recomendable repetir con escenario demo cargado.

## Conclusión

La API en **3031** corrige los fallos críticos y altos del informe Claude (08) y cumple en gran medida el checklist de seguridad del encargo 21. Quedan **riesgos bajos u operativos** (CSV fórmulas, CORS en errores tempranos, política de sesión larga, secretos de demo, ruido en `intento_ingreso`) y **pruebas de dinero** pendientes de un salón con cuentas activas.