# Encargo 09 — Accesibilidad, responsive, navegadores y rendimiento del frontend

**Agente:** Antigravity (gemini-4-neon-high) · **Escribir solo en:** `qa/gemini/`. No modifiques la aplicación: reporta.

El frontend ya compilado corre en `http://localhost:5190` contra la API de demo `http://localhost:3020`. Credenciales en el encabezado de `backend/prisma/demo.ts`. Lee `AGENTS.md` (reglas de diseño) y `frontend/src/`.

## Qué revisar

1. **Accesibilidad (WCAG 2.2 AA)** leyendo el código de `frontend/src/` y, si puedes, con Edge sin interfaz (`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe --headless=new --dump-dom` / `--screenshot`): etiquetas reales en campos, `aria-*`, foco visible, orden de tabulación, contraste de colores de `frontend/src/styles/tokens.css` en oscuro y claro (calcula las proporciones), objetivos táctiles ≥ 44 px, `prefers-reduced-motion`, textos alternativos, encabezados, idioma `lang="es"`.
2. **Formularios:** cada campo de `components/ui/campos/` usa el `inputMode`, `autoComplete` y `type` correctos; ¿algún `type="number"`? ¿Enter envía el formulario en la pantalla de ingreso? (se observó que no). ¿El botón "Mostrar" de la contraseña está bien ubicado y etiquetado? (se observó a la izquierda).
3. **Responsive:** capturas de `/ingreso` y `/salon` (inicia sesión en el navegador sin interfaz si lo logras; si no, revisa el CSS) a 360×640, 390×844, 768×1024, 1024×768, 1366×768, 1920×1080 y 3840×2160. Nada cortado, sin scroll horizontal.
4. **Compatibilidad de navegadores:** CSS o JS que no funcione en Safari 16 o Firefox (container queries, `:has`, `dvh`, `color-mix`, APIs nuevas). Revisa `.browserslistrc`.
5. **Rendimiento:** tamaño de los paquetes JS de `frontend/.next` (lista los chunks más grandes), imágenes (¿todas por `next/image` con `sizes`?), fuentes, re-renderizados del salón cada segundo (¿se re-renderiza toda la grilla?), memoria con 60 mesas.
6. **Reglas de diseño del proyecto:** nada de lo prohibido en `AGENTS.md`.

## Entregable

`qa/gemini/informe.md`: hallazgos por severidad con archivo:línea y la corrección exacta sugerida; tabla de contraste; tabla de tamaños de pantalla (✔/✘).
