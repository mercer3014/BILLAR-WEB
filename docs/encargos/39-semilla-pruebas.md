# Encargo 39 — Semilla del entorno de pruebas (sin mesas)

Se publica TACO en un servidor de pruebas (`billar.nickzar.online`). El dueño quiere entrar y **crear él mismo las mesas**, así que la base debe venir con todo lo demás cargado.

Crea `backend/prisma/pruebas.ts` y el script `"db:pruebas": "tsx prisma/pruebas.ts"` en `backend/package.json`. Reutiliza lo que ya hace `backend/prisma/demo.ts` (lee el archivo completo), pero en un script nuevo y **idempotente** (correrlo dos veces no duplica nada; usa upsert o búsqueda por código/nombre). Requiere que antes se haya corrido `prisma/semilla.ts` (permisos, unidades, denominaciones).

## Debe crear

- Organización **Billar El Junte** y una sucursal **Sucursal Centro** con su configuración (zona `America/La_Paz`, moneda Bs, ticket, minutos de cortesía, lo que `demo.ts` configure), roles de sistema (Dueño, Encargado, Cajero, Barra) con permisos según `ROLES_INICIALES`/`ROL_BARRA`.
- Usuario propietario **admin@gmail.com** con contraseña **admin123454321**, `es_propietario`, rol Dueño en la sucursal, sin obligarlo a cambiar la contraseña (reutiliza `asegurarAdministrador`). La contraseña puede venir de `ADMIN_CLAVE_PRUEBAS` en el entorno, con ese valor por defecto.
- **Caja(s)** de la sucursal (sin turnos abiertos) y métodos de pago (efectivo, QR, tarjeta, transferencia), como en la demo.
- **Categorías y productos** de la demo con sus **imágenes** (las rutas `/demo/productos/...` que ya usa), precios, costos, stock inicial (con su movimiento de kardex de stock inicial, para que el inventario cuadre), stock mínimo, combos y preparados con componentes, y `va_a_barra = true` en cervezas, tragos y preparados.
- **Proveedores** (los de la demo) y **clientes** (los de la demo, con su límite de fiado, **sin deudas**).
- Lo necesario para que el dueño pueda **crear mesas** desde Ajustes: tipos de mesa (Pool, Snooker, Carambola, Cartas, Sala/Karaoke, Consumo), **zonas** y **tarifas** de la demo.

## No debe crear

Mesas, sesiones, cuentas, ventas, pagos, turnos de caja, reservas, compras, mermas ni movimientos que no sean el stock inicial. Nada de usuarios de la demo con clave conocida (solo el admin).

## Pruebas

Corre `prisma/pruebas.ts` contra una base **desechable** (crea una con PGlite o usa `DATABASE_URL` apuntando a `taco_qa1`, que es de pruebas: puedes resetearla con `prisma migrate reset --force` **solo si la URL contiene `taco_qa1`**) dos veces seguidas y muestra conteos: organizaciones, sucursales, usuarios, productos, proveedores, clientes, tarifas, zonas, tipos de mesa, **mesas = 0**, cuentas = 0. Typecheck del backend. No toques `taco_dev`. No hagas commits ni instales nada. Resumen en español con la salida real.
