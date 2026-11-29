# Instrucciones para agentes (Claude, Cursor, Antigravity, Grok)

## Memoria del proyecto

La memoria vive en la bóveda Obsidian: `C:\Users\Cerezo Alex\OneDrive\Documentos\Obsidian\monorepo\01-Projects\billar-taco\`. Lee `README.md`, `modulos-y-datos.md` y los ADR antes de trabajar.

## Reglas

1. Responde y comenta el código en **español**. Base de datos en español (snake_case).
2. Respeta la estructura descrita en `README.md`. Backend por capas globales: cada archivo va en su carpeta según su tipo (`backend/src/controllers/clientes.controller.ts`, `services/clientes.service.ts`, `models/clientes.model.ts`, `modules/clientes.module.ts`). Nunca crees carpetas `controllers/` o `services/` dentro de otras. Frontend: rutas en `app/`, pantallas en `views/`, componentes en `components/<area>/`, hooks en `hooks/`, llamadas a la API en `services/`. Lo compartido va en `shared/`. Copia el patrón de mesas.
3. Toda consulta filtra por `sucursal_id` del contexto. Nunca confíes en un id de sucursal enviado por el cliente.
4. Validación con Zod en `shared/src/schemas`; los mismos esquemas en web y api.
5. Dinero en `Decimal`/`numeric`, nunca `float` en la base.
6. Lo transaccional (pagos, movimientos, cuentas, ítems) se **anula**, nunca se borra. Todo cambio importante va a la bitácora.
7. Interfaz: prohibido el diseño genérico de IA (sin Inter/Geist/Space Grotesk, sin degradados, sin emojis, sin glassmorphism, sin paleta violeta-negro, sin animaciones en todo). Mensajes y confirmaciones **centrados en un diálogo**, nunca avisos laterales.
8. Debe verse y funcionar igual en Chrome, Edge, Firefox y Safari, desde teléfonos hasta televisores. Objetivos táctiles de 44 px como mínimo.
9. No instales dependencias: pídeselas al orquestador. No toques archivos fuera de tu encargo.
10. No hagas commits ni push: el orquestador revisa y sube.
11. Nunca pongas secretos en el código ni en los commits.

## Verificación antes de entregar

```bash
pnpm --filter <paquete> typecheck
pnpm --filter <paquete> test
```
