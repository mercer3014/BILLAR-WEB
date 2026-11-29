# Encargo 04 — Imágenes reales en la demo

**Agente:** Cursor (composer-2.5) · **Carpeta:** solo `frontend/` (no instalar nada). Lee `AGENTS.md` y la estructura del `README.md`.

Las fotos ya están optimizadas en WebP en `frontend/public/demo/`:

- `fondos/ingreso.webp` (1600 px)
- `sucursales/centro.webp`, `equipetrol.webp`, `plan-3000.webp`
- `mesas/pool-1.webp`, `pool-2`, `pool-3`, `vip`, `pool-5`, `pool-6`, `pool-7`, `snooker`, `carambola`, `cartas-1`, `cartas-2`, `sala-privada`, `karaoke`, `consumo-1`, `consumo-2` (800 px)
- `productos/pacena-620`, `huari-620`, `coca-cola-2l`, `chuflay`, `cigarrillos`, `papas-fritas`, `agua-1500`, `corona-355`, `mani-salado`, `singani-1l`, `coca-cola-lata`, `fernet-coca` (480 px; aún no se usan, déjalas listas en un mock de productos)

## Qué hacer

1. **`mocks/salon.mock.ts`:** agrega `imagen: string` a `MesaEjemplo` y asigna la foto que corresponde a cada mesa (Pool 1 → `/demo/mesas/pool-1.webp`, VIP → `vip.webp`, etc.). Conserva `fotoRespaldo` como color mientras carga.
2. **Salas y mesas de consumo:** como en el prototipo (`docs/prototipo/s3.png`, fila inferior "Salas y mesas de consumo"), agrega al mock Sala privada (ocupada, paquete 3 h), Karaoke (reservada 22:00, seña Bs 50), Consumo 1 (ocupada, solo consumo, 4 pers.) y Consumo 2 (libre), y muéstralas en `views/pantalla-salon.tsx` en una fila de tarjetas horizontales compactas (`components/salon/tarjeta-compacta.tsx`) con la foto a la izquierda. Filtro "Consumo" y "Salas" deben funcionar.
3. **`components/salon/tarjeta-mesa.tsx`:** muestra la foto con `next/image` (`fill`, `object-cover`, `sizes` acordes a la grilla, `alt` descriptivo como "Mesa Pool 1"). Encima, un velo plano `rgba(0,0,0,.35)` solo cuando la mesa está ocupada/excedida/pausada para que se lean "EN VIVO", Agregar y Cobrar. Sin degradados de color. En modo claro, el velo igual.
4. **`views/pantalla-ingreso.tsx`:** el panel izquierdo usa `fondos/ingreso.webp` de fondo (`next/image` `fill` + `priority`, `object-cover`) con velo `rgba(0,0,0,.45)` para que el titular blanco se lea; las tarjetas de sucursal usan su foto en la miniatura (64×72).
5. **`mocks/productos.mock.ts`:** lista de los 12 productos del prototipo con nombre, precio, stock y su `imagen` (para la pantalla de productos que viene después).

## Verificación

`pnpm --filter @taco/frontend typecheck`, `lint` y `build` deben pasar. Que ninguna imagen quede deformada (siempre `object-cover`) ni deje la tarjeta sin altura fija. Responde con lo que cambiaste.
