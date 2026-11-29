# Encargo 19b — Terminar el nivel 9 (Ajustes)

Lee `AGENTS.md` y `docs/encargos/19-nivel9-ajustes.md`. El commit anterior de esta rama ya dejó hecho:

- Backend: sucursal actual (datos, foto, parámetros; solo propietario), zonas y tipos de mesa, tarifas (crear, editar, activar/desactivar; el esquema rechaza franjas solapadas, también las que cruzan medianoche). Mesas no pueden ir a zonas desactivadas.
- shared: esquemas Zod de todas las áreas y reglas de franjas, zona horaria y comparación de permisos.
- A medias: `usuarios-admin.model.ts`, `roles.model.ts`, `reglas-roles.ts` (sin servicio, controlador ni rutas).

## Falta (hazlo completo)

1. **Usuarios y roles** (`usuarios.gestionar`): servicios, controladores, módulo. Reglas: no se puede desactivar ni cambiar de rol al último Dueño/propietario activo; nadie puede dar ni administrar permisos que no tiene; un usuario creado solo con PIN se guarda con `debe_cambiar_clave = false`. Asignar/cambiar PIN (argon2id), desactivar, desbloquear (ya existe `POST /usuarios/:id/desbloquear`), forzar cambio de clave.
2. **Bitácora** (`bitacora.ver`): `GET /bitacora` con filtros (usuario, acción, entidad, fecha) y paginado. Oculta el detalle de movimientos de caja a quien no tenga `caja.ver_esperado`.
3. **Ticket** (`configuracion.editar`): leer y guardar `ConfiguracionTicket`.
4. **Pruebas**: cajero → 403 en usuarios/roles; quitar el último Dueño → 409; tarifa con franjas solapadas → 400; dar un permiso que no tengo → 403.
5. **Frontend**: `views/pantalla-ajustes.tsx` con secciones Sucursal, Mesas y zonas, Tarifas (con vista previa calculada con `calcularCobroTiempo`), Usuarios y roles, Dispositivos (rutas existentes en `services/` del frontend o `backend/src/controllers/dispositivos.controller.ts`), Ticket, Bitácora. Navegación lateral en escritorio, lista en teléfono. Cada sección solo si el usuario tiene el permiso. Quita `ajustes` de `constants/modulos-pendientes.ts`. Diálogos centrados, campos del sistema (`components/ui/campos`), 44 px, oscuro y claro.

## Reglas

Escribe solo dentro de esta carpeta. Sin curl, sin tocar la base, sin commits, sin instalar nada. Verifica con:

```
pnpm --filter @taco/shared build
pnpm --filter @taco/shared test
pnpm --filter @taco/backend typecheck
pnpm --filter @taco/backend test
pnpm --filter @taco/frontend typecheck
pnpm --filter @taco/frontend lint
```

Resumen en español al final.
