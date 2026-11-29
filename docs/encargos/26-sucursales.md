# Encargo 26 — Crear y administrar sucursales

**Agente:** Grok (cursor-agent grok-4.7-high) · **Escribir en:** `backend/src/`, `backend/test/`, `shared/src/`, `shared/test/`, `frontend/src/components/ajustes/seccion-sucursales.tsx` (nuevo), `frontend/src/views/pantalla-ajustes.tsx` (solo para agregar la sección), `frontend/src/services/`, `frontend/src/components/layout/selector-sucursal.tsx`. Lee `AGENTS.md`. **No toques** `seccion-sucursal.tsx` (otro agente le agrega la foto).

**Referencia:** `docs/prototipo/pantallas/s19.png` (Ajustes → Sucursales).

## Backend (`sucursales.gestionar`, solo propietario)

- `GET /sucursales` con resumen por sucursal: ventas de hoy, mesas en uso de total, efectivo en caja, por cobrar, caja abierta (cajero) — solo lectura, eficiente.
- `POST /sucursales`: código único por organización (3–5 letras), nombre, dirección, ciudad, teléfono. En una transacción crea también: caja de mostrador, parámetros por defecto (`ParametroSucursal`: tolerancia de arqueo Bs 5, corte de jornada 06:00), configuración de ticket por defecto, correlativos necesarios, zona "General", y asigna al creador el rol Dueño en la nueva sucursal. Bitácora.
- `PATCH /sucursales/:id` (datos) y `POST /sucursales/:id/desactivar` (409 si tiene turno abierto o cuentas abiertas; nunca la última activa).
- Pruebas: código duplicado → 409; encargado → 403; desactivar con turno abierto → 409; la nueva sucursal aparece en `cambiar-sucursal` del dueño.

## Frontend

- Sección **Sucursales** en Ajustes (solo propietario): indicadores arriba (ventas hoy, mesas en uso, por cobrar, cajas abiertas) y tarjetas por sucursal como `s19.png` con botones **Entrar** (cambia de sucursal) y **Ajustes**; botón **Nueva sucursal** que abre un diálogo centrado compacto (grilla, anchos acordes).
- El selector de sucursal de la barra superior debe listar la nueva sucursal sin recargar.

## Reglas

Formularios compactos, diálogos centrados, oscuro y claro. No instales dependencias ni hagas commits. Verifica con las órdenes de siempre. Resumen en español.
