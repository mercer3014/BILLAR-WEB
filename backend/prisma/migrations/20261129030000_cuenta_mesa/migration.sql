-- La cuenta guarda en qué mesa está (también las de solo consumo, sin partida por tiempo)
ALTER TABLE "cuenta" ADD COLUMN "mesa_id" UUID;
CREATE INDEX "cuenta_mesa_id_estado_idx" ON "cuenta"("mesa_id", "estado");
-- Misma sucursal que la cuenta (FK compuesta, como el resto de tablas hijas)
ALTER TABLE "cuenta" ADD CONSTRAINT "cuenta_misma_sucursal_mesa"
  FOREIGN KEY ("sucursal_id", "mesa_id") REFERENCES "mesa"("sucursal_id", "id");
-- Una sola cuenta abierta por mesa
CREATE UNIQUE INDEX "cuenta_una_abierta_por_mesa" ON "cuenta"("mesa_id") WHERE "estado" = 'ABIERTA' AND "mesa_id" IS NOT NULL;
