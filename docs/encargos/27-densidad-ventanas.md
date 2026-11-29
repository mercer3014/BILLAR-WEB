# Encargo 27 — Densidad y tamaños de Caja, Clientes, Reportes, Ajustes e Ingreso

**Agente:** Antigravity (gemini-4-neon-high) · **Escribir solo en:** `frontend/src/views/pantalla-caja.tsx`, `frontend/src/components/caja/`, `frontend/src/views/pantalla-clientes.tsx`, `frontend/src/components/clientes/`, `frontend/src/views/pantalla-reportes.tsx`, `frontend/src/components/reportes/`, `frontend/src/components/ajustes/seccion-tarifas*`, `seccion-usuarios-roles*`, `seccion-dispositivos*`, `seccion-ticket*`, `seccion-bitacora*`. No toques otros archivos (otros agentes trabajan en salón, productos, mesas y sucursales).

El usuario siente que **todo es demasiado grande**: inputs a todo el ancho para datos cortos, tarjetas muy anchas, mucho espacio vacío. Compara cada pantalla con el prototipo (`docs/prototipo/pantallas/s8.png` caja/arqueo, `s13`–`s17` clientes/reportes/tarifas, `s18.png` usuarios, `s20.png`) y con el HTML `docs/prototipo/prototipo-sin-imagenes.html`.

## Qué cambiar

- Formularios en grilla con anchos acordes al dato (montos, códigos, teléfonos, cantidades cortos; nombres y razón social anchos); varias columnas en escritorio, una en teléfono.
- Tablas y listas más densas (filas de 44–48 px), tarjetas de indicadores más bajas, títulos y cifras proporcionados.
- Diálogos con ancho según el contenido (no gigantes para 2 campos), sin scroll innecesario a 1440×944.
- Usuarios y roles como `s18.png`: lista a la izquierda y ficha con matriz de permisos a la derecha.
- Mantén los componentes de `components/ui/campos/` (no cambies sus filtros), objetivos táctiles ≥ 44 px, oscuro y claro, 360–1920 px.

## Reglas

No ejecutes comandos de terminal si no puedes; el orquestador corre typecheck y lint después. No instales dependencias ni hagas commits. Al final, lista de archivos cambiados y qué cambió en cada pantalla.
