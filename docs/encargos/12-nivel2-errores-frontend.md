# Encargo 12 — Nivel 2: errores visibles del frontend

**Agente:** Claude CLI (sonnet) · **Escribir solo en:** `frontend/src/`. Lee `AGENTS.md` y `qa/gemini/informe.md` completo (archivo:línea y corrección sugerida de cada hallazgo).

No toques `backend/` ni `shared/`: otro agente trabaja ahí al mismo tiempo. **No toques** `components/salon/tarjeta-mesa.tsx` ni la lógica de botones del salón: eso es del nivel 3.

## Corregir

1. **C-02 — `CampoMonto` multiplica por 10/100.** Texto de edición en estado local; formatear solo al salir del campo; `parsearMontoCampo` respeta el punto decimal que produce `filtrarCampo`. Escribe pruebas unitarias de `utils/monto-campo.ts` si hay runner en el frontend; si no, deja un ejemplo verificable en tu resumen (entrada → valor).
2. **C-03 y A-07 — Barra superior.** En teléfono (360–390 px) el botón de usuario no debe encimarse con el selector de sucursal ni el menú salir de la pantalla. Usa `DropdownMenu` de `radix-ui` (ya instalado) para el menú de usuario, con `Escape` y clic fuera. El selector de sucursal: si el usuario tiene una sola sucursal, que sea texto; si tiene varias, un `DropdownMenu` que llame al servicio existente de cambiar sucursal (revisa `services/auth.service.ts`) e invalide las consultas. El formulario "Registrar este equipo" pasa a un diálogo centrado.
3. **Cifras falsas en la barra superior.** Fuera del salón, "Por cobrar", "Mesas" y "Turno" no deben mostrar 0 inventados: consulta el resumen (el mismo servicio del salón, con TanStack Query y la misma `queryKey`) o muestra "—" mientras no haya datos. La insignia fija `8` de `constants/enlaces-nav.ts` se reemplaza por las mesas en uso reales o se quita.
4. **C-04 — Tarjetas compactas** aplastadas a 768–1366 px: grilla `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4`.
5. **A-04 — PIN:** Enter y la tecla OK envían. `CampoPin` recibe `onConfirmar`. El listener global de teclado no actúa si hay un `[role="dialog"]` abierto o el foco está en otro campo.
6. **A-01, A-02, A-03 — Contraste.** Ajusta `styles/tokens.css` con los valores que propone el informe y verifica tú las proporciones. Badge EN VIVO sobre foto: texto claro fijo.
7. **C-01 — Rendimiento del salón:** `React.memo` en las tarjetas, reloj aislado en un subcomponente, y cachear `Intl.DateTimeFormat` está en shared (no lo toques; anótalo para el orquestador).
8. **M-01** doble anillo de foco (envolver la base de `globals.css` en `@layer base`), **M-06** `hourCycle: 'h23'`, **A-11** `min-w-0 w-full` en el input de `Campo`, **B-05** estilo `disabled` en `Boton`, **B-03** `useId()` en `Campo` y `CampoPin`, **B-04** diálogo con `max-h` y scroll, **M-11** `disabled` al botón del ojo.

## Verificación

```bash
pnpm --filter @taco/frontend typecheck
pnpm --filter @taco/frontend lint
```

No hagas commits ni instales dependencias. Resumen en español: hallazgo → archivo → cómo se comprueba.
