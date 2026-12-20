-- Simplificación del esquema: se eliminan 10 tablas sin uso en backend/src (65 -> 55 tablas).

-- 1. Índices y restricciones de reglas-base.sql que dependían de columnas/tablas eliminadas
DROP INDEX IF EXISTS "suscripcion_una_vigente";
DROP INDEX IF EXISTS "conciliacion_pago_una_vez";
DROP INDEX IF EXISTS "pago_referencia_bancaria_unica";
ALTER TABLE "pago_proveedor" DROP CONSTRAINT IF EXISTS "pago_proveedor_origen";

-- 2. Llaves foráneas e índices en tablas que se conservan
ALTER TABLE "item_cuenta" DROP CONSTRAINT IF EXISTS "item_cuenta_promocion_id_fkey";
ALTER TABLE "pago" DROP CONSTRAINT IF EXISTS "pago_cuenta_bancaria_id_fkey";
DROP INDEX IF EXISTS "pago_cuenta_bancaria_id_estado_idx";
ALTER TABLE "movimiento_inventario" DROP CONSTRAINT IF EXISTS "movimiento_inventario_lote_id_fkey";
ALTER TABLE "pago_proveedor" DROP CONSTRAINT IF EXISTS "pago_proveedor_cuenta_bancaria_id_fkey";

-- 3. Columnas huérfanas en tablas que se conservan
ALTER TABLE "item_cuenta" DROP COLUMN IF EXISTS "promocion_id";
ALTER TABLE "pago" DROP COLUMN IF EXISTS "cuenta_bancaria_id";
ALTER TABLE "movimiento_inventario" DROP COLUMN IF EXISTS "lote_id";
ALTER TABLE "pago_proveedor" DROP COLUMN IF EXISTS "cuenta_bancaria_id";

-- 4. Tablas sin uso (en orden de dependencias)
DROP TABLE IF EXISTS "conciliacion_linea";
DROP TABLE IF EXISTS "conciliacion";
DROP TABLE IF EXISTS "suscripcion";
DROP TABLE IF EXISTS "plan";
DROP TABLE IF EXISTS "recuperacion_clave";
DROP TABLE IF EXISTS "cuenta_bancaria";
DROP TABLE IF EXISTS "lote";
DROP TABLE IF EXISTS "promocion";
DROP TABLE IF EXISTS "integracion";
DROP TABLE IF EXISTS "notificacion";

-- 5. Enums huérfanos
DROP TYPE IF EXISTS "estado_suscripcion";
DROP TYPE IF EXISTS "uso_cuenta_bancaria";
DROP TYPE IF EXISTS "origen_conciliacion";
DROP TYPE IF EXISTS "estado_conciliacion";
DROP TYPE IF EXISTS "lado_conciliacion";
DROP TYPE IF EXISTS "estado_coincidencia";
DROP TYPE IF EXISTS "tipo_integracion";

-- 6. Recrear reglas actualizadas
CREATE INDEX "pago_referencia_bancaria_idx" ON "pago" ("sucursal_id", "metodo_pago_id", "referencia")
  WHERE "referencia" IS NOT NULL AND "estado" <> 'RECHAZADO';

ALTER TABLE "pago_proveedor" ADD CONSTRAINT "pago_proveedor_origen" CHECK (
  ("origen" = 'CAJA' AND "movimiento_caja_id" IS NOT NULL)
  OR ("origen" = 'BANCO' AND "movimiento_caja_id" IS NULL)
);
