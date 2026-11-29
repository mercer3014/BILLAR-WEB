# Encargo 25 — Subir fotos propias, imágenes de productos y Productos compacto

**Agente:** Cursor (composer-2.5) · **Escribir en:** `backend/src/`, `backend/test/`, `shared/src/`, `shared/test/`, `frontend/src/components/productos/`, `frontend/src/views/pantalla-productos.tsx`, `frontend/src/components/ui/` (componente nuevo de imagen), `frontend/src/components/ajustes/seccion-mesas*` y `seccion-sucursal*` (solo el campo de foto), `frontend/src/services/`. Lee `AGENTS.md`.

**Referencias:** `docs/prototipo/pantallas/s10.png` (galería + "Subir imagen / Arrastra aquí" + mis imágenes), `s11.png`/`s12.png` (densidad de Productos y Compras), `s5.png` (tarjetas de producto con foto).

## 1. Subida de imágenes (backend)

- Ruta `POST /archivos` (multipart, campo `archivo`) con permiso `productos.editar` o `mesas.editar` o `configuracion.editar` según el `uso` enviado (`producto`, `mesa`, `sucursal`). Usa el modelo `Archivo` existente (organización, ruta, tipo MIME, tamaño, hash SHA-256; reutiliza si el hash ya existe).
- Seguridad: máximo 5 MB; aceptar solo JPEG, PNG y WebP **verificando la firma de bytes**, no solo la extensión ni el `Content-Type`; nombre de archivo generado por el servidor (UUID), nunca el del cliente; guardado fuera del código fuente en un directorio configurable (`DIRECTORIO_SUBIDAS`, por defecto `backend/subidas/`, añádelo a `.gitignore`); límite de solicitudes.
- Si `sharp` ya está disponible en el monorepo (`node_modules`), redimensiona a máx. 1200 px y convierte a WebP; si no, guarda tal cual (no instales nada).
- Ruta `GET /archivos/:id` que sirve el archivo con `Content-Type` correcto, `X-Content-Type-Options: nosniff` y caché larga; solo archivos de la organización de la sesión.
- `GET /archivos?uso=` lista las imágenes de la organización ("Mis imágenes").
- Producto, mesa y sucursal guardan `imagen_id` (ya existen las columnas); agrega `imagenId` a sus esquemas de creación/edición si falta.
- Pruebas: archivo que dice ser PNG pero es texto → 400; > 5 MB → 413; otra organización → 404; sin permiso → 403.

## 2. Componente `SelectorImagen` (frontend)

Vista previa, "Subir imagen" con arrastrar y soltar o tocar (en teléfono abre cámara o galería con `accept="image/*"`), galería de imágenes de demo y "Mis imágenes", quitar imagen. Úsalo en: diálogo de producto, editar mesa (Ajustes → Mesas) y foto de sucursal (Ajustes → Sucursal).

## 3. Productos más compacto

- Grilla del catálogo: a 1440 px al menos 5–6 columnas; tarjeta con foto cuadrada o 4:3 de ~120 px de alto, nombre, código·categoría en una línea, precio y stock en una fila, botón Editar pequeño o ícono. El título de la pantalla no debe truncarse ("Product…").
- **Diálogo de producto:** dos columnas (izquierda imagen con `SelectorImagen`; derecha campos). Campos con ancho acorde a su contenido en una grilla: Código (corto) + Código de barras; Nombre (ancho completo); Descripción; Categoría + Unidad + Tipo en una fila; Precio + Costo + Stock mínimo en una fila (cortos). Nada de inputs a todo el ancho para datos de 4–8 caracteres. Alto mínimo de campo 40–44 px, etiquetas compactas.
- Revisa con el mismo criterio los diálogos de Compras, Proveedores, Ajuste y Conteo (`components/productos/*`): formularios en grilla, anchos acordes, sin scroll innecesario a 1440×944.
- Las imágenes de producto deben verse también en la pantalla de detalle de mesa (otro agente la construye; expón la URL de imagen en `GET /productos` y `GET /productos/fichas` como `imagenUrl`).

## Reglas

No instales dependencias ni hagas commits. Verifica con las órdenes de siempre (shared build/test, backend typecheck/test, frontend typecheck/lint). Resumen en español.
