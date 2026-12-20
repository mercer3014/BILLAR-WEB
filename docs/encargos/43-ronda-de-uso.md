# Encargo 43 — Ronda de uso del dueño (más intuitivo y más compacto)

El dueño probó el sistema y pidió estos cambios. Lee `AGENTS.md` y `docs/encargos/42-redondeo-y-densidad.md` (escala de redondeo y densidad que ya rige). Medidas como YoContador: botones y campos con alto `h-[var(--control-h)]` (34 px con mouse, 44 en táctil), etiquetas de formulario con la clase `etiqueta-campo`, cabecera de 44 px. Español en todo. El dueño **no es técnico**: los textos deben decir qué hace cada cosa, sin jerga contable («sangría», «reporte X») sin explicación.

Trabajas en el worktree `C:\Users\Cerezo Alex\OneDrive\Escritorio\BILLAR-wt\el-junte` (rama `revision/el-junte`). NO cambies de rama ni hagas commits. **Toca solo los archivos de tu parte**; otros agentes editan el resto al mismo tiempo. Si necesitas algo de otra parte, anótalo en tu informe. Base de datos local de esta rama: `taco_rama` (ya configurada en `backend/.env`); la API corre en el puerto 3021 y el frontend en 5191.

Al terminar: `pnpm --filter @taco/frontend exec tsc --noEmit -p .`, `pnpm --filter @taco/frontend lint` y, si tocaste backend, `pnpm --filter @taco/backend exec tsc --noEmit -p .` y las pruebas de lo que cambiaste (`pnpm --filter @taco/backend test`, `pnpm --filter @taco/shared test`). Informe en `qa/ronda-43/<parte>.md`: qué cambiaste, archivos, qué no pudiste verificar.

## Partes

### A · Cobro y punto de venta
Archivos: `frontend/src/views/pantalla-ventas.tsx`, `frontend/src/components/salon/dialogo-cobrar.tsx`, `linea-pago.tsx`, `ticket-cobro.tsx` y lo que estos usen dentro de `components/salon` para cobrar (no `tarjeta-*`, no `buscador-cliente.tsx`).
1. Ventas: las pestañas «Punto de venta | Ventas de hoy» y el buscador van **en una sola fila** (pestañas a la izquierda, buscador al lado ocupando el resto, alto `--control-h`). Menos espacio arriba.
2. **Rediseñar el cobro** (mismo diálogo en Ventas y en Salón) para que sea rápido e intuitivo para alguien que no sabe:
   - Arriba, grande: **Total a cobrar**.
   - Método de pago como **botones grandes con ícono** (Efectivo, QR, Tarjeta… los que devuelva la API de métodos de pago), uno elegido por defecto: Efectivo.
   - Si es efectivo: campo «Recibe» con **botones rápidos** (Exacto, y billetes que superen el total: 10, 20, 50, 100, 200) y el **Cambio** bien visible.
   - Un botón principal claro «Cobrar Bs X».
   - Lo avanzado queda detrás de enlaces discretos: «Pagar con varios métodos» (el pago mixto actual), «Fiar a un cliente» (crédito actual). Cada uno con una línea que explica qué hace.
   - No cambies las reglas de negocio ni las llamadas a la API (mismos cuerpos de `cobrar`, idempotencia, fiado, mixto): solo la presentación y el orden.

### B · Caja y clientes
Archivos: `frontend/src/views/pantalla-caja.tsx`, `frontend/src/components/caja/*`, `frontend/src/views/pantalla-clientes.tsx`, `frontend/src/components/clientes/*`. Backend solo si falta un endpoint de lectura para el historial (en `backend/src/controllers/caja.controller.ts`, `services/caja.service.ts`, `models/caja*`).
1. Caja centrada en **Abrir caja** y **Cerrar caja** (acción principal, grande). Las demás acciones pasan a un grupo secundario con nombres claros y una línea de ayuda:
   - «Sangría» → **«Retirar efectivo a la caja fuerte»** (sacar billetes de la gaveta para guardarlos; no es un gasto).
   - «Egreso» → **«Registrar un gasto o pago»** (hielo, limpieza, adelanto de sueldo, pago a proveedor).
   - «Ingreso» → **«Agregar efectivo a la caja»** (cambio que trae el dueño).
   - «Reporte X» → **«Ver resumen del turno»** (cuánto se vendió hasta ahora, sin cerrar).
   - «Merma» se quita de Caja (ya vive en Inventario).
   - Agrega **Historial de cajas**: lista de turnos cerrados (fecha, cajero, esperado, contado, diferencia) con su resumen. Si la API no lo da, agrega un `GET` de lectura en caja.
2. Clientes:
   - Avatar/inicial de cada cliente **redondo** (`rounded-full`).
   - Reordena la cabecera para ahorrar espacio: pestañas «Clientes | Reservas», filtro (Todos / Con saldo / Sin saldo como selector o píldoras), buscador, «Nuevo cliente» y «Exportar» en **una o dos filas compactas**; las tarjetas de número de clientes / por cobrar / con saldo pasan a una franja de cifras pequeñas en línea (como la cabecera nueva: etiqueta pequeña + cifra).

### C · Bitácora y ticket
Archivos: `frontend/src/components/ajustes/seccion-bitacora.tsx`, `frontend/src/views/pantalla-bitacora.tsx`, `frontend/src/components/ajustes/seccion-ticket.tsx`, `frontend/src/components/salon/ticket-cobro.tsx` **solo si A no lo toca (coordínalo leyendo, no edites si A ya lo cambió: anota)**, backend de bitácora y ticket (`controllers/bitacora*`, `services/bitacora*`, `models/bitacora*`, `controllers/ticket*`, `services/ticket*`, `models/ticket*`), `backend/prisma/schema.prisma` (solo el modelo `ConfiguracionTicket`) y una migración nueva en `backend/prisma/migrations`, y `shared/src/schemas` de ticket.
1. Bitácora como la de YoContador: estudia `C:\Users\Cerezo Alex\OneDrive\Escritorio\yocontable\apps\frontend\src` (busca la bitácora/auditoría) y su backend. El dueño dice que abajo «no aparecen los logs»: cada evento debe poder **abrirse y ver el detalle** (quién, cuándo, módulo, acción, qué cambió antes/después en forma legible, no JSON crudo), con paginado o «cargar más».
2. Ticket: la vista previa debe salir **con datos de ejemplo** (2–3 productos, un cliente, una mesa) y opciones para **mostrar u ocultar** en lo impreso: nombre del cliente, mesa, cajero, detalle de tiempo, logo; logo en **blanco y negro**. La fecha y el número de ticket siempre se imprimen. Guarda las opciones nuevas en `ConfiguracionTicket` (migración) y úsalas al imprimir.

### D · Ajustes: sucursal, logo y mesas
Archivos: `frontend/src/components/ajustes/seccion-sucursal.tsx`, `seccion-mesas-zonas.tsx`, `frontend/src/views/pantalla-ajustes.tsx`, `frontend/src/components/sucursales/*`, `frontend/src/views/pantalla-sucursales.tsx`, `frontend/src/components/ui/marca-el-junte.tsx`, `frontend/src/views/pantalla-ingreso.tsx` (solo el logo), backend de sucursales/organización y tipos de mesa (`controllers/sucursales*`, `services/sucursales*`, `models/sucursales*`, `controllers/mesas*`, `services/mesas*`, `models/mesas*`) y `shared/src/schemas` de esas partes. Sin cambios de esquema (la organización ya tiene `logo_id`).
1. Quita la **imagen de cada sucursal** (subir/elegir foto de la sucursal) de los formularios y del lobby.
2. **Logo del sistema configurable**: el logo que hoy es fijo («Billar El Junte», `marca-el-junte.tsx`) sale de `organizacion.logo_id`. Se cambia **desde fuera de la sucursal**: en el lobby, el dueño tiene «Logo y nombre del negocio» (subir imagen, nombre comercial). El ingreso, el lobby y el menú lateral muestran ese logo (si no hay, el actual por defecto).
3. Mesas y zonas: que se entienda dónde **agregar mesas, zonas y tipos de mesa** (p. ej. Pool, Snooker, Carambola, Consumo, u otros sectores de servicio). Agrega la gestión de **tipos de mesa** (crear, renombrar, si cobra tiempo o no, desactivar) si no existe, con su API.

### E · Proveedores y compras (Antigravity)
Archivos: `frontend/src/views/pantalla-proveedores.tsx`, `frontend/src/components/productos/dialogo-proveedor.tsx`, `frontend/src/views/pantalla-compras.tsx`, `backend/prisma/demo.ts`.
1. Proveedores: la lista en **tabla con columnas** (nombre, NIT, teléfono, correo, dirección, productos, acciones); en teléfono, filas apiladas. El formulario del proveedor ordenado en columnas (2 en escritorio).
2. Compras aparece vacío: en `demo.ts` agrega 3–4 compras de ejemplo a proveedores existentes (Centro), coherentes con el stock.

### Claude (orquestador)
Menú lateral (al expandir se superpone sin empujar el contenido), quitar «Panel» del menú, paleta de colores nueva (pendiente de que el dueño elija), y la integración y verificación final.
