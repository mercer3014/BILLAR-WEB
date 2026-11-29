# Encargo 17 — Nivel 7: Clientes y reservas

**Agente:** Claude CLI (sonnet) · **Escribir en:** `backend/src/`, `backend/test/`, `backend/prisma/demo.ts`, `shared/src/`, `shared/test/`, `frontend/src/`. Reglas comunes del encargo 15. Modelos `Cliente` y `Reserva` (exclusión por `tstzrange` en `reglas-base.sql`: dos reservas no se pisan en la misma mesa).

## Backend

- Clientes (`clientes.editar`): CRUD con tipo, nombre, teléfono (8 dígitos Bolivia), correo, CI/NIT con complemento, razón social, límite de crédito, notas; búsqueda por nombre, teléfono o documento; borrado lógico.
- Estado de cuenta del cliente: cuentas fiadas pendientes, saldo total, historial de consumo. Cobro de fiado (`cuentas.cobrar`, pago con `es_cobro_de_fiado`), parcial o total.
- Reservas (`reservas.gestionar`): crear, editar, cancelar, marcar no-show; seña opcional (pago). Choque de horario → 409 con mensaje claro (traduce el error de la restricción de exclusión). Listado por día.
- Abrir una mesa reservada enlaza `reserva_id` en la cuenta y marca la reserva como cumplida (pendiente del nivel 3).

## Frontend

Reemplaza `/clientes` por `views/pantalla-clientes.tsx` con pestañas **Clientes** (búsqueda, ficha, crear/editar en diálogo, estado de cuenta, cobrar fiado) y **Reservas** (agenda del día por mesa y hora, crear/editar/cancelar). Las reservas del día se ven en el salón (ya existe el estado RESERVADA). Quita `clientes` de `modulos-pendientes.ts`. Teléfono con `CampoTelefono`, documento con `CampoDocumento`, montos con `CampoMonto`, fechas y horas con controles nativos accesibles.

## Pruebas y verificación

Reserva solapada → 409; cliente con fiado pendiente no se puede borrar → 409; cobro de fiado parcial deja saldo correcto. Cuatro órdenes de siempre y `curl`. No hagas commits ni instales nada. Resumen en español.
