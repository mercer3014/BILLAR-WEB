# Encargo 24 — Salón compacto y pantalla de detalle de mesa (como el prototipo)

**Agente:** Cursor (composer-2.5) · **Escribir en:** `frontend/src/` (salón, detalle, cobro) y, si hace falta una ruta nueva, `backend/src/` + `shared/src/`. Lee `AGENTS.md`.

**Referencia obligatoria:** las capturas del prototipo en `docs/prototipo/pantallas/` (`s3.png` salón, `s4.png` abrir mesa, `s5.png` detalle de mesa, `s6.png` cobrar, `s7.png` ticket) y el HTML `docs/prototipo/prototipo-sin-imagenes.html` (abre `#s3`, `#s5`, `#s6`; copia medidas, espaciados y jerarquía del CSS de esas pantallas). El sistema real usa las fotos reales de `frontend/public/demo/`.

## 1. Tarjetas del salón más compactas (`components/salon/tarjeta-mesa*.tsx`, `views/pantalla-salon.tsx`)

El usuario las ve demasiado altas. Como en `s3.png`:
- Foto más baja (≈ 120 px a 1440 px de ancho), botones Agregar/Cobrar sobre la foto un poco más chicos (alto 36–40 px, texto 13 px); pausar y mover como íconos pequeños en una esquina, sin tapar el nombre.
- **Tiempo y monto en la misma fila** (reloj a la izquierda, monto a la derecha), tamaño de cifra menor que el actual.
- Una sola línea breve debajo, sin redundancia ni salto de línea (por ejemplo `en 12 min → Bs 304,50`, o `Pausa · 8 min`, o `Toca para abrir`); truncar si no cabe.
- La barra de progreso del tiempo del prototipo (franja gris entre descripción y reloj) es opcional; si la pones, que muestre el avance hacia el próximo cambio de bloque.
- Grilla: a 1440 px deben verse 5–6 columnas sin que crezca el alto; revisa 1024, 1366, 1920 y teléfono.

## 2. Pantalla de detalle de mesa `/salon/[mesaId]` (reemplaza el diálogo de Agregar)

Como `s5.png`, tres columnas:
- **Izquierda — catálogo:** buscador, botón Combos, categorías como mosaicos con ícono (Más vendidos, Cervezas, Gaseosas, Tragos, Cigarrillos, Snacks, Combos), y **tarjetas de producto con imagen**, nombre, stock (en rojo si bajo), precio y botón `+`; un número en la esquina indica cuántos ya hay en la cuenta. Tocar `+` agrega 1 (con la API existente `POST /cuentas/:id/items`).
- **Centro — cuenta:** encabezado con insignia, mesa, cliente, hora de apertura y jugadores; fila destacada "Tiempo de mesa" con lo cobrado; lista de ítems con miniatura, precio unitario, `−` cantidad `+`, subtotal y `×` para anular (con motivo, respetando permisos); al pie: cantidad de productos, tiempo, **TOTAL** grande, botón principal **Cobrar Bs X**, y botones **Pre-cuenta** (imprime sin cobrar) y **Descuento**.
- **Derecha — mesa:** foto con nombre, tiempo jugado grande, barra de avance, regla de tarifa (bloque, tolerancia), aviso "Cobrar ahora Bs X · en N min pasa a Bs Y", y botones **Traspasar**, **Pausar/Reanudar**, **Dividir cuenta** (si no existe en la API, muéstralo deshabilitado con explicación) y **+30 min** (solo si la modalidad es por minutos; si no existe en la API, agrégalo en backend con permiso `mesas.abrir`, bitácora y prueba).
- En teléfono y tablet, las tres columnas se apilan o se convierten en pestañas (Productos · Cuenta · Mesa).
- Desde la tarjeta: "Agregar" y tocar una mesa ocupada navegan a esta pantalla; "Cobrar" puede abrir directamente el diálogo de cobro.

## 3. Diálogo de cobro como `s6.png`

Dos columnas: resumen de ítems, descuento con Bs/% y motivo, NIT/CI y razón social a la izquierda; a la derecha método (Efectivo, QR, Mixto), total grande, recibido grande con atajos (Exacto, montos redondos), cambio en verde. Mantén la lógica actual (idempotencia, fiado, pago mixto, anular).

## Reglas

Nada de diseño genérico (ver `AGENTS.md`), diálogos centrados, oscuro y claro, objetivos táctiles ≥ 44 px salvo los botones sobre la foto (≥ 36 px). No instales dependencias ni hagas commits. Verifica:

```
pnpm --filter @taco/shared build && pnpm --filter @taco/shared test
pnpm --filter @taco/backend typecheck && pnpm --filter @taco/backend test
pnpm --filter @taco/frontend typecheck && pnpm --filter @taco/frontend lint
```

Resumen en español al final.
