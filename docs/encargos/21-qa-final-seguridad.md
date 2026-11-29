# Encargo 21 — QA final: auditoría de seguridad

**Agente:** Cursor (composer-2.5) · **Escribir solo en:** `qa/cursor-final/`. No modifiques la aplicación.

**Objetivo:** API de pruebas `http://localhost:3031/api/v1` (base `taco_qa2`, desechable). **Nunca uses 3020 ni 3030.** Socket.IO en `http://localhost:3031/tiempo-real`. Credenciales: `admin@gmail.com` / `admin123454321` y las de `backend/prisma/demo.ts`.

Lee `AGENTS.md`, `qa/claude/informe.md` (auditoría anterior: comprueba que **cada** hallazgo C1, A1–A3, M1–M5, B1–B10 esté corregido o siga abierto) y todo `backend/src/`. Confirma con ataques reales (scripts Node con `fetch` en `qa/cursor-final/`, sin instalar nada).

## Revisa

1. Autenticación y sesiones: guards, `@Requiere` en toda escritura de los módulos nuevos (cuentas, caja, productos, compras, proveedores, clientes, reservas, reportes, ajustes, usuarios, roles, bitácora, ticket); sesión tras `salir`, tras cambiar clave, tras desactivar usuario, tras revocar dispositivo; cambio de clave obligatorio.
2. Escalada de privilegios: un encargado no puede darse permisos de dueño, crear un rol con más permisos de los que tiene, quitar al último dueño, ni desbloquearse a sí mismo.
3. Aislamiento entre sucursales: con sesión de Equipetrol intenta leer o escribir cuentas, productos, clientes, reservas, turnos, reportes y bitácora de Centro usando sus IDs.
4. Arqueo ciego: un cajero sin `caja.ver_esperado` no puede deducir el esperado por ninguna ruta (turno, reporte X, bitácora, socket, mensajes de error).
5. Integridad de dinero: montos manipulados por el cliente, totales negativos, descuentos mayores al total, cambio negativo, pagos duplicados, rechazar un QR ya confirmado, cobrar fiado más que la deuda.
6. Inyección y fugas: `$queryRaw` de reportes, CSV (inyección de fórmulas `=`, `+`, `-`, `@` en nombres exportados), errores 500, cabeceras.
7. Socket.IO: escuchar otra sucursal, emitir eventos, conexión sin cookie.
8. Dependencias: `pnpm audit --prod` en la raíz y resumen.

## Entregable

`qa/cursor-final/informe.md`: hallazgos por severidad con archivo:línea, reproducción exacta, impacto y corrección; estado de cada hallazgo de la auditoría anterior; lo verificado correcto. No hagas commits.
