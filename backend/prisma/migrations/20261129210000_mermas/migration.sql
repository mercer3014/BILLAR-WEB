-- Clase consultable de ajuste/merma y turno de caja en el kardex
ALTER TABLE "movimiento_inventario" ADD COLUMN "clase_ajuste" VARCHAR(30);
ALTER TABLE "movimiento_inventario" ADD COLUMN "turno_id" UUID;

CREATE INDEX "movimiento_inventario_sucursal_id_turno_id_idx"
  ON "movimiento_inventario"("sucursal_id", "turno_id");
CREATE INDEX "movimiento_inventario_sucursal_id_clase_ajuste_fecha_idx"
  ON "movimiento_inventario"("sucursal_id", "clase_ajuste", "fecha");

ALTER TABLE "movimiento_inventario"
  ADD CONSTRAINT "movimiento_inventario_turno_id_fkey"
  FOREIGN KEY ("turno_id") REFERENCES "turno_caja"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Misma sucursal que el movimiento (FK compuesta)
ALTER TABLE "movimiento_inventario"
  ADD CONSTRAINT "movimiento_inventario_misma_sucursal_turno"
  FOREIGN KEY ("sucursal_id", "turno_id") REFERENCES "turno_caja"("sucursal_id", "id");

-- Nuevo permiso inventario.merma y asignación inicial a los roles del sistema existentes
INSERT INTO "permiso" ("id", "codigo", "modulo", "descripcion", "tipo_valor", "orden")
VALUES (gen_random_uuid(), 'inventario.merma', 'inventario', 'Registrar mermas, roturas y cortesías', 'BOOLEANO', 18)
ON CONFLICT ("codigo") DO NOTHING;

INSERT INTO "rol_permiso" ("rol_id", "permiso_id", "valor")
SELECT r."id", p."id", 'true'
FROM "rol" r
JOIN "permiso" p ON p."codigo" = 'inventario.merma'
WHERE r."es_sistema" = true AND r."nombre" IN ('Cajero', 'Encargado', 'Dueño')
ON CONFLICT ("rol_id", "permiso_id") DO NOTHING;
