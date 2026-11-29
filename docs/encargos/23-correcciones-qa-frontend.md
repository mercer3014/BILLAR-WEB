# Encargo 23 — Corregir la QA final del frontend

**Agente:** Cursor (composer-2.5) · **Escribir en:** `frontend/src/`, `shared/src/`, `shared/test/`. Lee `AGENTS.md` y **`qa/gemini-final/informe.md` completo** (cada hallazgo trae archivo:línea y la corrección exacta; la sección 8 es el plan priorizado).

## Corregir todo, en este orden

1. **Críticos N-C01, N-C02, N-C03**:
   - tokens inexistentes `--accion` y `--fondo` en reportes;
   - `CampoTexto` (`nombreCosa`) debe aceptar `:` en horas;
   - los nombres de cosas (mesas, zonas, dispositivos, tarifas, sucursales, roles, negocio) deben aceptar dígitos: crea o ajusta en `shared/src/schemas/campos.schema.ts` un tipo de campo para nombres de cosas que permita letras, dígitos, espacios y `.,-&:/()#'`, y úsalo donde corresponda. Los nombres de personas siguen sin dígitos.
   - Añade pruebas en `shared/test/` para los filtros cambiados.
2. **Todos los altos N-A01 … N-A09**: gráficos SVG con alternativa textual (tabla o `aria-label` con los datos), eje de horas y leyenda; `autoComplete` correcto (email de terceros `off` o `email`, nueva clave `new-password`); un solo `<h1>` por pantalla; `confirmar()` antes de desactivar usuario o forzar cambio de clave; validación con mensajes en los diálogos de Ajustes (nada de envíos silenciosos); buscador de productos con `CampoTexto`; contraste de `--ocupada` sobre `--ele` y bordes ≥ 3:1 (verifica tú las proporciones); `CampoDocumento` admite letras con PASAPORTE/CEX.
3. **Todos los medios N-M01 … N-M11 y bajos N-B01 … N-B06.**
4. Hallazgos del orquestador en el diálogo **Nuevo producto**: el código de barras usa `inputMode="numeric"` y solo dígitos; los tres `<select>` (categoría, unidad, tipo) y la casilla necesitan etiqueta visible asociada (`<label htmlFor>`).
5. Pendiente anterior A-11: `lg:flex-wrap` en la barra de filtros del salón.

## Reglas

Diseño del sistema (`AGENTS.md`), diálogos centrados, 44 px, oscuro y claro, 360–3840 px. No toques `backend/`. No instales dependencias ni hagas commits. Verifica:

```
pnpm --filter @taco/shared build
pnpm --filter @taco/shared test
pnpm --filter @taco/frontend typecheck
pnpm --filter @taco/frontend lint
```

Al final, resumen en español: hallazgo → archivo → cómo se comprueba.
