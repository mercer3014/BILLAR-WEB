# Encargo 40 — Auditoría responsive (Agente A / Cursor)

- **Fecha:** 30/11/2026
- **Ámbito:** `pantalla-salon`, `pantalla-detalle-mesa`, `pantalla-ventas`, `pantalla-barra`, `pantalla-caja`, `pantalla-clientes`, `pantalla-panel` y componentes en `components/salon`, `caja`, `clientes`, `barra`, `panel`.
- **Verificación local:** `pnpm --filter @taco/shared build`, `pnpm --filter @taco/frontend exec tsc --noEmit` y `pnpm --filter @taco/frontend lint` sin errores. **No** se abrió navegador en esta sesión; los anchos citados salen del análisis de maquetación (CSS/Tailwind) y del encargo (360–430 px).

## Resumen

| Área | Hallazgos corregidos | Pendiente / otro agente |
|------|----------------------|-------------------------|
| Salón + detalle | 5 | `globals.css` (`.salon-grilla` TV 4K) → Agente B / layout |
| Ventas + catálogo | 3 | — |
| Clientes + buscador | 2 | — |
| Panel dueño | 2 | — |
| Barra / Caja | 0 (revisado) | — |

## Problemas encontrados y correcciones

### Salón

| Archivo | Ancho / contexto | Problema | Corrección |
|---------|------------------|----------|------------|
| `components/salon/tarjeta-mesa.tsx` | 360–480 px | `sizes` de la foto asumía `50vw` pero `.salon-grilla` es 1 columna (`100vw`) bajo 480 px (imagen subóptima / M-04 del informe Gemini). | `sizes` con `(max-width: 480px) 100vw` primero. |
| `views/pantalla-salon.tsx` | 1280+ px | Sin altura de panel fija en laptop; la grilla crecía con la página en vez de scroll interno (criterio encargo §6). | Contenedor `lg:h-[calc(100dvh-64px)]` + `overflow-hidden`; grilla con `overflow-y-auto`. |
| `components/salon/panel-cuenta-mesa.tsx` | 360 px | Línea de consumo: imagen, texto, ± (36 px), monto y anular en una sola fila → riesgo de desborde horizontal; ± bajo 44 px táctil. | `flex-wrap`, bloque de acciones en segunda fila en móvil; botones ± y anular `min-h/w-[44px]`. |
| `components/salon/dialogo-abrir-mesa.tsx` | 360 px | Atajos de minutos en `grid-cols-4` muy estrechos en diálogo. | `grid-cols-2` en móvil, `sm:grid-cols-4`. |
| `components/salon/catalogo-mesa.tsx` | táctil | Botón «+» flotante 36×36 px. | `min-h-[44px] min-w-[44px]`. |

### Ventas

| Archivo | Ancho / contexto | Problema | Corrección |
|---------|------------------|----------|------------|
| `views/pantalla-ventas.tsx` | 360 px (pestaña venta) | Últimas filas del catálogo quedaban bajo la barra fija del ticket (`bottom-[56px]`). | `pb-14` en el contenedor de catálogo en móvil (`lg:pb-0`). |
| `views/pantalla-ventas.tsx` | 360 px (hoja ticket) | Línea del ticket: controles + monto en fila rígida → desborde con montos largos. | `flex-wrap` y fila de controles/monto que ocupa ancho completo en móvil. |

### Clientes

| Archivo | Ancho / contexto | Problema | Corrección |
|---------|------------------|----------|------------|
| `components/clientes/panel-clientes.tsx` | 360 px | Métricas en `grid-cols-3` con `cifras-lg` sin `min-w-0` → montos largos empujan el ancho. | `min-w-0`, `truncate`, `tabular-nums`, tipografía un poco menor en móvil en «Por cobrar». |
| `components/salon/buscador-cliente.tsx` | 360 px / táctil | Crédito en 3 columnas fijas en diálogos estrechos; filas de resultado `min-h-10`. | Crédito apilado bajo 400 px; filas `min-h-[44px]`. |

### Panel dueño

| Archivo | Ancho / contexto | Problema | Corrección |
|---------|------------------|----------|------------|
| `components/panel/tablero-panel.tsx` | 360 px | Bloque «Hoy»: Ticket/Tiempo/Consumo en 3 columnas apretadas. | Una columna bajo 400 px; montos con `truncate` + `title`. |
| `components/panel/tablero-panel.tsx` | 360 px | Fila de alerta: botón «Ir» podía quedar fuera en textos largos. | `flex-wrap` en la fila. |

### Barra

| Archivo | Ancho / contexto | Problema | Corrección |
|---------|------------------|----------|------------|
| `views/pantalla-barra.tsx` | 360 px | Contenedor sin `min-w-0` (hijo de `main` flex). | Añadido `min-w-0` defensivo. |

### Revisado sin cambio (ya conforme)

- **`views/pantalla-detalle-mesa.tsx`:** Pestañas móvil, `lg:h-[calc(100dvh-64px)]`, paneles con `min-w-0`.
- **`views/pantalla-caja.tsx`**, **`components/caja/resumen-turno.tsx`**, **`components/caja/panel-cobros.tsx`:** grillas `grid-cols-1` en móvil, filas con `flex-wrap`, apertura con `sticky bottom-[56px]` en móvil.
- **`views/pantalla-barra.tsx`:** columnas con `FilaDesplazable`, tarjetas con objetivos ≥ 44 px en acciones principales.
- **`pb-[56px]`** en móvil: ya en `components/layout/layout-operacion.tsx` (Agente B; no modificado).

## Componentes compartidos (`components/ui`) — sin editar (Agente B / informe)

Ningún cambio obligatorio detectado en esta pasada. Si en uso real a 360 px el **pie de `Dialogo`** no envuelve botones con textos largos, conviene revisar `components/ui/dialogo.tsx` (flex-wrap en acciones).

## Componente fuera de ámbito pero relacionado

- **`frontend/src/styles/globals.css` — `.salon-grilla`:** sin breakpoints para pantallas muy anchas (TV 4K); hallazgo histórico M-09. Corresponde a layout/estilos globales (Agente B).