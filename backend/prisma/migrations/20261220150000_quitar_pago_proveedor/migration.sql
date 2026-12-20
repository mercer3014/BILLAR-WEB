-- Retira tabla pago_proveedor sin pantalla ni uso en el frontend (55 -> 54 tablas).
DROP TRIGGER IF EXISTS "pago_proveedor_sin_borrado" ON "pago_proveedor";
DROP TABLE IF EXISTS "pago_proveedor";
