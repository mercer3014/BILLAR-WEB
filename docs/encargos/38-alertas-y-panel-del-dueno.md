# Encargo 38 — Alertas de plata quieta y panel del dueño en el celular

Dos cosas para que el dueño no pierda plata sin enterarse: **alertas** dentro del sistema y un **panel resumido pensado para su celular**.

Lee `AGENTS.md`. Capas, Zod en `shared`, `@Requiere`, multi-sucursal (cada sucursal es independiente; el dueño ve todas las suyas). Reutiliza servicios existentes (salón, caja, reportes, reservas, pagos por verificar) en lugar de duplicar consultas. Sin migraciones salvo que sea imprescindible.

## 1. Alertas

`GET /alertas` (sucursal actual; con `?todas=1` y permiso de dueño, todas las sucursales) devuelve una lista calculada al momento, cada una con `tipo`, `gravedad` (aviso / urgente), `titulo` corto, `detalle`, `desde` (hace cuánto), `monto` si aplica y `enlace` a la pantalla donde se resuelve:

- **Tiempo vencido sin cobrar**: partida fija/prepago excedida hace más de 10 min (urgente a los 30).
- **Mesa abierta sin movimiento**: partida en juego más de 3 h sin agregar consumo ni pausar (aviso).
- **Cuenta por cobrar sin mesa** con más de 60 min (aviso) — incluye ventas de mostrador y divisiones.
- **Reserva que no llegó**: pasada la tolerancia y sin abrir (aviso).
- **Pagos por verificar** (QR/transferencia) pendientes más de 30 min (urgente).
- **Caja abierta de más**: turno abierto más de 14 h (aviso).
- **Stock bajo el mínimo** de productos que se venden (aviso, agrupado en una sola alerta con la cantidad).

Umbrales como constantes en `shared` (fáciles de cambiar). Permiso: quien tenga `cuentas.cobrar` ve las operativas; stock y caja solo con permisos de inventario/caja correspondientes.

**Interfaz**: una **campana** en la barra superior (`components/layout/barra-superior.tsx`, botón circular como el de tema, con insignia roja del número de alertas urgentes o gris si solo hay avisos). Al tocarla abre un panel lateral (reutiliza `components/layout/hoja-lateral.tsx`) con las alertas ordenadas por gravedad y antigüedad; cada una con botón "Ir" a su enlace. Se refresca cada 60 s y con los eventos de tiempo real que ya existen (salón, caja, reservas). Una alerta urgente nueva hace un aviso discreto (insignia que pulsa una vez), nunca un toast que tape la pantalla.

## 2. Panel del dueño (`/panel`, grupo Gestión del menú, ícono nuevo `panel`)

Pensado **primero para teléfono** (375 px), y que en escritorio se vea como un tablero ordenado:

- Selector de sucursal con opción **Todas** (si es dueño).
- Tarjetas grandes:
  - **Ahora**: mesas en uso / total y % de ocupación, por cobrar en este momento.
  - **Hoy**: ventas cobradas hoy vs ayer **a la misma hora** (flecha y %), ticket promedio, tiempo de mesa vs consumo.
  - **Cajas**: cada turno abierto (caja, cajero, desde cuándo, efectivo esperado) y el último cierre con su diferencia (sobrante/faltante en color).
  - **Alertas**: las 3 más importantes y "Ver todas".
  - **Por sucursal** (si "Todas"): fila por sucursal con ventas de hoy, ocupación y alertas.
- Actualización en vivo (eventos + cada 60 s), con "Actualizado hace X s".
- Permiso: `reportes.ver` (o el equivalente que ya usa Reportes).

`GET /panel?sucursalId|todas` en el backend que arma todo en una sola respuesta.

No toques `components/salon/*`, `components/caja/*`, `views/pantalla-ventas.tsx` ni `views/pantalla-inventario.tsx` (otros agentes trabajan ahí). En `constants/enlaces-nav.ts` solo agrega tu enlace.

## Pruebas

Backend: cada tipo de alerta aparece con datos de prueba y desaparece al resolverse; permisos; "hoy vs ayer a la misma hora" con fechas fijas en hora de La Paz.

## Verificación

shared build+test, backend typecheck+test, frontend typecheck+lint — **pega la salida final real**. Revisa `/panel` a 375 px y 1366 px, claro y oscuro. No hagas commits, no instales nada, no uses curl ni toques la base de desarrollo. Resumen en español con archivos cambiados. Nada de SIAT, meseros ni propinas.
