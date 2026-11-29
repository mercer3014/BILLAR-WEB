# Encargo 11 — Nivel 1: corregir la auditoría de seguridad

**Agente:** Claude CLI (sonnet) · **Escribir solo en:** `backend/src/`, `backend/test/`, `shared/src/`, `shared/test/`. Lee `AGENTS.md` y `qa/claude/informe.md` completo (tiene la reproducción exacta de cada hallazgo).

No toques `frontend/`: otro agente trabaja ahí al mismo tiempo.

## Corregir (en este orden)

1. **C1 — Permisos en mesas.** `@Requiere('mesas.editar')` en `POST`, `PATCH`, `PUT orden` y `DELETE` de `mesas.controller.ts`; además exigir `tarifas.editar` si el `PATCH` cambia `tarifaId` (en el servicio). Agrega una prueba que recorra la metadata de **todos** los controladores y falle si una ruta de escritura (POST/PUT/PATCH/DELETE) no tiene `@Requiere` ni `@Publico` (con una lista explícita de excepciones justificadas: `auth/*`).
2. **A1 — `_` como comodín en el correo.** Buscar el usuario por igualdad exacta del correo normalizado (minúsculas) y `eliminado_en IS NULL`. Sin `mode: 'insensitive'`. Prueba con `due_o@...` y `_____@...` → 401.
3. **A2 — Bloqueo por anónimos.** Los fallos de contraseña nunca llevan a bloqueo **permanente**: tope en el nivel de 60 min. El bloqueo no invalida sesiones ya abiertas. Actualiza `shared/src/rules/bloqueo.rule.ts` y sus pruebas, y el texto que use el frontend si sale de shared (`textoPoliticaBloqueo` está en el frontend: no lo toques, anota en tu resumen el texto nuevo que corresponde). Añade una ruta `POST /usuarios/:id/desbloquear` con `@Requiere('usuarios.gestionar')` que reinicie el nivel, con bitácora.
4. **A3 — PIN fuera de su dispositivo.** `cambiar-sucursal` rechaza sesiones con método PIN (403, mensaje claro: "Para cambiar de sucursal ingresa con tu correo"). En `esSesionVigente`, toda sesión PIN sin `dispositivo_id` es inválida.
5. **M1** — al crear o editar mesa, validar que zona, tarifa, tipo e imagen pertenezcan a la misma sucursal/organización (422 si no).
6. **M2** — no permitir borrar una mesa con cuenta abierta ni desactivar una con partida en curso (409).
7. **M4** — el gateway de Socket.IO vuelve a validar la sesión periódicamente (cada 60 s) y desconecta si ya no es vigente; al `salir`, desconecta los sockets de esa sesión.
8. **M5** — mismo mensaje y mismo código para correo inexistente y contraseña errónea; ejecuta un hash argon2 ficticio cuando el usuario no existe para igualar tiempos. El 423 solo si la cuenta existe **y** la contraseña fue correcta… no: el 423 delata existencia; devuelve 401 genérico mientras esté bloqueada y registra el intento.
9. **B1** — `PATCH` parcial no borra campos no enviados (color).
10. **B2** — enteros fuera de rango → 400 por validación Zod, nunca 500.
11. **B4** — `serveClient: false` en Socket.IO.
12. **B5** — `POST /auth/salir` exige `Content-Type: application/json`.
13. **B7** — si `debeCambiarClave` es true, solo se permiten `auth/*`; si la organización no está activa, 403.

M3 (X-Forwarded-For) se resuelve en despliegue (proxy): solo documenta en tu resumen la configuración recomendada. B6, B8, B9, B10: anótalos, no los implementes.

## Verificación obligatoria

```bash
pnpm --filter @taco/shared test
pnpm --filter @taco/backend typecheck
pnpm --filter @taco/backend test
pnpm --filter @taco/backend lint
```

Todo en verde. No hagas commits, no instales dependencias. Al final, resumen en español: hallazgo → archivo → prueba que lo cubre.
