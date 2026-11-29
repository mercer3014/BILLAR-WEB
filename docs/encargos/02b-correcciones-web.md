# Encargo 02b — Correcciones de la revisión del orquestador

> Nota (2026-11-28): encargo histórico. Las rutas `apps/api`, `apps/web` y `packages/shared` pasaron a `backend/`, `frontend/` y `shared/` con carpetas por capa (ver README).

**Agente:** Cursor (composer-2.5) · **Carpeta:** solo `apps/web/`.

Revisión visual a 390, 1440 y 1920 px, en oscuro y en claro. Corregir:

1. **Tarjeta de mesa, cifras partidas:** a 1440 px el monto se parte en dos líneas ("Bs" arriba y "35,00" abajo) y en las mesas libres "— : —" y "Bs 20,00/h" también se parten. El cronómetro y el monto deben ir siempre en una línea cada uno (`white-space: nowrap`, `font-variant-numeric: tabular-nums`). Si no caben juntos, el monto baja **completo** debajo del cronómetro. Usa `clamp()` para el tamaño, no un valor fijo.
2. **Teléfono (390 px), desborde horizontal:** la grilla muestra dos columnas y la segunda queda cortada fuera de la pantalla. A ≤ 480 px debe ser una sola columna a todo el ancho, y la página nunca debe tener scroll horizontal (`min-width: 0` en los hijos de grid y flex). Los filtros por tipo sí pueden deslizarse horizontalmente, pero con `overflow-x: auto` y sin cortarse a la mitad de un botón sin indicación.
3. **Ingreso:** el texto "3 intentos, luego 5 min de bloqueo" está mal. La regla es la de `BLOQUEO` en `@taco/shared`: 5 intentos, luego 5 min, y el bloqueo va subiendo. Usa las constantes, no un texto fijo. Quita el punto naranja suelto que aparece a la izquierda de "Entrar".
4. **Barra superior en teléfono:** las métricas ocupan media pantalla. A ≤ 640 px muestra solo "Por cobrar" y "Mesas" en una fila; el resto va en un panel desplegable.
5. Verifica que en `/salon` ninguna acción de la tarjeta dependa solo de `:hover` (las tablets no tienen hover).

Terminado cuando `typecheck`, `lint` y `build` de `@taco/web` pasan. Responde con lo que cambiaste.
