-- =============================================================================
-- Reglas que Prisma no expresa. Se agregan al final de la primera migración
-- (prisma migrate dev --create-only, pegar este contenido, luego aplicar).
-- =============================================================================

-- Un solo turno abierto (o en arqueo) por caja
CREATE UNIQUE INDEX IF NOT EXISTS turno_caja_un_abierto_por_caja
  ON turno_caja (caja_id) WHERE estado IN ('ABIERTO', 'EN_ARQUEO');

-- Un cajero no puede tener dos turnos abiertos a la vez
CREATE UNIQUE INDEX IF NOT EXISTS turno_caja_un_abierto_por_cajero
  ON turno_caja (cajero_id) WHERE estado IN ('ABIERTO', 'EN_ARQUEO');

-- Una sola jornada abierta por sucursal
CREATE UNIQUE INDEX IF NOT EXISTS jornada_una_abierta_por_sucursal
  ON jornada (sucursal_id) WHERE estado IN ('ABIERTA', 'REABIERTA');

-- Una mesa no puede tener dos partidas en juego a la vez
CREATE UNIQUE INDEX IF NOT EXISTS sesion_mesa_una_activa_por_mesa
  ON sesion_mesa (mesa_id) WHERE estado IN ('EN_JUEGO', 'PAUSADA');

-- Montos válidos
ALTER TABLE pago ADD CONSTRAINT pago_monto_no_negativo CHECK (monto >= 0 AND cambio >= 0);
ALTER TABLE movimiento_caja ADD CONSTRAINT movimiento_monto_positivo CHECK (monto > 0);
ALTER TABLE turno_caja ADD CONSTRAINT turno_fondo_no_negativo CHECK (fondo_inicial >= 0);
ALTER TABLE conteo_caja_detalle ADD CONSTRAINT conteo_cantidad_no_negativa CHECK (cantidad >= 0);
ALTER TABLE item_cuenta ADD CONSTRAINT item_cantidad_positiva CHECK (cantidad > 0);

-- Bitácora inmutable: solo INSERT
CREATE OR REPLACE FUNCTION impedir_cambios() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'La tabla % no admite % (registro inmutable)', TG_TABLE_NAME, TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER bitacora_inmutable
  BEFORE UPDATE OR DELETE ON bitacora
  FOR EACH ROW EXECUTE FUNCTION impedir_cambios();

-- Lo transaccional se anula, nunca se borra
CREATE TRIGGER pago_sin_borrado BEFORE DELETE ON pago FOR EACH ROW EXECUTE FUNCTION impedir_cambios();
CREATE TRIGGER movimiento_caja_sin_borrado BEFORE DELETE ON movimiento_caja FOR EACH ROW EXECUTE FUNCTION impedir_cambios();
CREATE TRIGGER arqueo_sin_borrado BEFORE DELETE ON arqueo FOR EACH ROW EXECUTE FUNCTION impedir_cambios();
CREATE TRIGGER cuenta_sin_borrado BEFORE DELETE ON cuenta FOR EACH ROW EXECUTE FUNCTION impedir_cambios();
CREATE TRIGGER item_cuenta_sin_borrado BEFORE DELETE ON item_cuenta FOR EACH ROW EXECUTE FUNCTION impedir_cambios();
CREATE TRIGGER movimiento_inventario_sin_borrado BEFORE DELETE ON movimiento_inventario FOR EACH ROW EXECUTE FUNCTION impedir_cambios();

-- El monto de un movimiento de caja no se edita (se anula con motivo)
CREATE OR REPLACE FUNCTION movimiento_caja_monto_fijo() RETURNS trigger AS $$
BEGIN
  IF NEW.monto <> OLD.monto OR NEW.tipo <> OLD.tipo OR NEW.direccion <> OLD.direccion THEN
    RAISE EXCEPTION 'No se puede modificar el monto ni el tipo de un movimiento de caja; anúlalo';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER movimiento_caja_monto_inmutable
  BEFORE UPDATE ON movimiento_caja
  FOR EACH ROW EXECUTE FUNCTION movimiento_caja_monto_fijo();

-- Pendiente (fase de seguridad): Row Level Security por sucursal con
-- SET app.sucursal_id en cada transacción, como segunda barrera de aislamiento.
