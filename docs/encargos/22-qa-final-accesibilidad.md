# Encargo 22 — QA final: accesibilidad, validación de campos, responsive y diseño

**Agente:** Antigravity (Gemini) · **Escribir solo en:** `qa/gemini-final/`. **Solo lectura de código**: no ejecutes comandos ni modifiques la aplicación.

Lee `AGENTS.md`, tu informe anterior `qa/gemini/informe.md` y todo `frontend/src/` (incluidas las pantallas nuevas: caja, productos, clientes, reportes, ajustes, cambiar-clave y los diálogos del salón).

## Revisa

1. **Estado de cada hallazgo anterior** (C-01…B-06): corregido o abierto, con archivo:línea.
2. **Cada campo de cada formulario** (lista exhaustiva por pantalla): componente usado (`components/ui/campos/*`), `type`, `inputMode` (teclado numérico en montos, enteros, teléfono, PIN; email en correo), `autoComplete`, `maxLength`, filtro de caracteres (solo dígitos en numéricos, solo texto donde corresponde, sin caracteres especiales innecesarios), etiqueta visible asociada, mensaje de error. Señala todo `<input>` crudo que no use los campos del sistema y todo `type="number"`.
3. **Diálogos y mensajes**: todos centrados (`avisar`/`confirmar`/diálogos Radix), nunca toasts laterales; foco inicial, `Escape`, foco de retorno, scroll en pantallas bajas; confirmación antes de acciones irreversibles (cobrar, anular, cerrar caja, eliminar, revocar).
4. **Accesibilidad WCAG 2.2 AA**: nombres accesibles, objetivos de 44 px, contraste (recalcula con `styles/tokens.css`), encabezados, tablas con `<th>`, gráficos SVG de reportes con alternativa textual.
5. **Responsive** por CSS: 360, 390, 768, 1024, 1366, 1920 y 3840 px en cada pantalla nueva; tablas anchas con scroll propio; nada cortado.
6. **Diseño**: reglas prohibidas de `AGENTS.md` (degradados, emojis, glassmorphism, fuentes prohibidas, toasts laterales), coherencia entre pantallas, modo claro y oscuro.

## Entregable

`qa/gemini-final/informe.md`: hallazgos por severidad con archivo:línea y corrección exacta, tabla de campos por pantalla, tabla de tamaños (✔/✘), estado de los hallazgos anteriores.
