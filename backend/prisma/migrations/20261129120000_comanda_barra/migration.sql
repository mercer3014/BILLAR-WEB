-- Comanda a barra: productos marcables, estado en ítems y rol Barra

CREATE TYPE "estado_barra" AS ENUM ('PENDIENTE', 'LISTO', 'ENTREGADO');

ALTER TABLE "producto" ADD COLUMN "va_a_barra" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "item_cuenta"
  ADD COLUMN "estado_barra" "estado_barra",
  ADD COLUMN "listo_en" TIMESTAMPTZ(6),
  ADD COLUMN "entregado_en" TIMESTAMPTZ(6),
  ADD COLUMN "listo_por_id" UUID;

ALTER TABLE "item_cuenta"
  ADD CONSTRAINT "item_cuenta_listo_por_id_fkey"
  FOREIGN KEY ("listo_por_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "item_cuenta_sucursal_id_estado_barra_idx" ON "item_cuenta"("sucursal_id", "estado_barra");

-- Rol de sistema «Barra» en cada organización que aún no lo tiene (permisos: semilla idempotente)
INSERT INTO "rol" ("id", "organizacion_id", "nombre", "descripcion", "es_sistema", "estado", "creado_en", "actualizado_en")
SELECT
  gen_random_uuid(),
  o."id",
  'Barra',
  'Pantalla de comandas en barra',
  true,
  'ACTIVO',
  NOW(),
  NOW()
FROM "organizacion" o
WHERE NOT EXISTS (
  SELECT 1 FROM "rol" r WHERE r."organizacion_id" = o."id" AND r."nombre" = 'Barra'
);