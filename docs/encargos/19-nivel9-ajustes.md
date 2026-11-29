# Encargo 19 — Nivel 9: Ajustes y seguridad

**Agente:** Claude CLI (sonnet) · **Escribir en:** `backend/src/`, `backend/test/`, `shared/src/`, `shared/test/`, `frontend/src/`. Reglas comunes del encargo 15. Ya existen rutas de mesas (`mesas.controller.ts`), dispositivos y desbloqueo de usuarios: reutilízalas.

## Backend

- Sucursales (`sucursales.gestionar`, solo propietario): datos, foto, parámetros (`ParametroSucursal`: tolerancia de arqueo, minutos de cortesía, corte de jornada).
- Zonas y mesas (`mesas.editar`): ordenar, editar, desactivar (respetando las reglas del nivel 1).
- Tarifas (`tarifas.editar`): franjas horarias que cruzan medianoche, bloques, tolerancia, mínimo, redondeo; vista previa calculada con `calcularCobroTiempo`.
- Usuarios y roles (`usuarios.gestionar`): crear usuario (persona + correo o solo PIN), asignar rol por sucursal, asignar/cambiar PIN, desactivar, desbloquear, forzar cambio de clave; roles con permisos editables (los de sistema no se borran).
- Dispositivos (`dispositivos.gestionar`): listar, registrar, revocar.
- Bitácora (`bitacora.ver`): listado filtrable por usuario, acción, entidad y fecha, paginado.
- Ticket (`configuracion.editar`): `ConfiguracionTicket`.

## Frontend

Reemplaza `/ajustes` por `views/pantalla-ajustes.tsx` con navegación lateral por sección (en teléfono, lista que entra a cada sección): Sucursal, Mesas y zonas, Tarifas, Usuarios y roles, Dispositivos, Ticket, Bitácora. Cada sección muestra solo lo que el usuario puede ver según sus permisos. Quita `ajustes` de `modulos-pendientes.ts`; si ya no queda ninguno, borra la vista y la constante de módulos pendientes.

## Pruebas y verificación

Cajero no ve ni puede llamar a usuarios/roles (403); no se puede quitar el último Dueño; tarifa con franjas que se solapan → 400. Cuatro órdenes de siempre y `curl`. No hagas commits ni instales nada. Resumen en español.
