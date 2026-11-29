-- =============================================================================
-- Reglas que Prisma no expresa. Se agregan al final de la primera migración
-- (prisma migrate dev --create-only, pegar este contenido, luego aplicar).
-- Origen: diseño inicial + auditoría de Grok 4.7 (2026-11-28), revisada por Claude.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- -----------------------------------------------------------------------------
-- 1. Aislamiento: un hijo no puede apuntar a un padre de otra sucursal
--    (FK compuestas sobre (sucursal_id, id))
-- -----------------------------------------------------------------------------
CREATE UNIQUE INDEX caja_sucursal_id ON caja (sucursal_id, id);
CREATE UNIQUE INDEX jornada_sucursal_id ON jornada (sucursal_id, id);
CREATE UNIQUE INDEX turno_caja_sucursal_id ON turno_caja (sucursal_id, id);
CREATE UNIQUE INDEX cuenta_sucursal_id ON cuenta (sucursal_id, id);
CREATE UNIQUE INDEX mesa_sucursal_id ON mesa (sucursal_id, id);
CREATE UNIQUE INDEX producto_sucursal_id ON producto (sucursal_id, id);

ALTER TABLE turno_caja
  ADD CONSTRAINT turno_caja_misma_sucursal_caja FOREIGN KEY (sucursal_id, caja_id) REFERENCES caja (sucursal_id, id),
  ADD CONSTRAINT turno_caja_misma_sucursal_jornada FOREIGN KEY (sucursal_id, jornada_id) REFERENCES jornada (sucursal_id, id);
ALTER TABLE cuenta
  ADD CONSTRAINT cuenta_misma_sucursal_jornada FOREIGN KEY (sucursal_id, jornada_id) REFERENCES jornada (sucursal_id, id),
  ADD CONSTRAINT cuenta_misma_sucursal_turno FOREIGN KEY (sucursal_id, turno_id) REFERENCES turno_caja (sucursal_id, id);
ALTER TABLE pago
  ADD CONSTRAINT pago_misma_sucursal_cuenta FOREIGN KEY (sucursal_id, cuenta_id) REFERENCES cuenta (sucursal_id, id),
  ADD CONSTRAINT pago_misma_sucursal_turno FOREIGN KEY (sucursal_id, turno_id) REFERENCES turno_caja (sucursal_id, id),
  ADD CONSTRAINT pago_misma_sucursal_jornada FOREIGN KEY (sucursal_id, jornada_id) REFERENCES jornada (sucursal_id, id);
ALTER TABLE sesion_mesa
  ADD CONSTRAINT sesion_misma_sucursal_mesa FOREIGN KEY (sucursal_id, mesa_id) REFERENCES mesa (sucursal_id, id),
  ADD CONSTRAINT sesion_misma_sucursal_cuenta FOREIGN KEY (sucursal_id, cuenta_id) REFERENCES cuenta (sucursal_id, id);
ALTER TABLE item_cuenta
  ADD CONSTRAINT item_misma_sucursal_cuenta FOREIGN KEY (sucursal_id, cuenta_id) REFERENCES cuenta (sucursal_id, id),
  ADD CONSTRAINT item_misma_sucursal_producto FOREIGN KEY (sucursal_id, producto_id) REFERENCES producto (sucursal_id, id);
ALTER TABLE movimiento_caja
  ADD CONSTRAINT movimiento_misma_sucursal_turno FOREIGN KEY (sucursal_id, turno_id) REFERENCES turno_caja (sucursal_id, id),
  ADD CONSTRAINT movimiento_misma_sucursal_caja FOREIGN KEY (sucursal_id, caja_id) REFERENCES caja (sucursal_id, id);
ALTER TABLE arqueo
  ADD CONSTRAINT arqueo_misma_sucursal_turno FOREIGN KEY (sucursal_id, turno_id) REFERENCES turno_caja (sucursal_id, id);

-- Administrador de plataforma = único usuario sin organización
ALTER TABLE usuario ADD CONSTRAINT usuario_admin_o_organizacion CHECK (
  (es_admin_plataforma AND organizacion_id IS NULL) OR (NOT es_admin_plataforma AND organizacion_id IS NOT NULL)
);

-- -----------------------------------------------------------------------------
-- 2. Unicidades (parciales: respetan borrado lógico y valores nulos)
-- -----------------------------------------------------------------------------
CREATE UNIQUE INDEX usuario_correo_unico ON usuario (lower(correo)) WHERE correo IS NOT NULL AND eliminado_en IS NULL;
CREATE UNIQUE INDEX persona_documento_unico ON persona (organizacion_id, tipo_documento, numero_documento, COALESCE(complemento, ''))
  WHERE numero_documento IS NOT NULL;
CREATE UNIQUE INDEX cliente_documento_unico ON cliente (sucursal_id, tipo_documento, numero_documento, COALESCE(complemento, ''))
  WHERE numero_documento IS NOT NULL AND eliminado_en IS NULL;
CREATE UNIQUE INDEX organizacion_nit_unico ON organizacion (nit) WHERE nit IS NOT NULL;
CREATE UNIQUE INDEX sucursal_codigo_activo ON sucursal (organizacion_id, codigo) WHERE eliminado_en IS NULL;
CREATE UNIQUE INDEX sucursal_codigo_sin_unico ON sucursal (organizacion_id, codigo_sucursal_sin) WHERE codigo_sucursal_sin IS NOT NULL;
CREATE UNIQUE INDEX zona_nombre_activo ON zona (sucursal_id, lower(nombre)) WHERE eliminado_en IS NULL;
CREATE UNIQUE INDEX mesa_codigo_activo ON mesa (sucursal_id, codigo) WHERE eliminado_en IS NULL;
CREATE UNIQUE INDEX categoria_nombre_activo ON categoria_producto (sucursal_id, lower(nombre)) WHERE eliminado_en IS NULL;
CREATE UNIQUE INDEX producto_codigo_activo ON producto (sucursal_id, codigo) WHERE eliminado_en IS NULL;
CREATE UNIQUE INDEX producto_barras_activo ON producto (sucursal_id, codigo_barras) WHERE codigo_barras IS NOT NULL AND eliminado_en IS NULL;
CREATE UNIQUE INDEX suscripcion_una_vigente ON suscripcion (organizacion_id) WHERE estado IN ('PRUEBA', 'ACTIVA');
CREATE UNIQUE INDEX pago_referencia_bancaria_unica ON pago (cuenta_bancaria_id, referencia)
  WHERE referencia IS NOT NULL AND estado <> 'RECHAZADO';
CREATE UNIQUE INDEX conciliacion_pago_una_vez ON conciliacion_linea (pago_id) WHERE pago_id IS NOT NULL AND lado = 'SISTEMA';

-- Un solo turno abierto por caja y por cajero; una jornada abierta por sucursal;
-- una partida activa por mesa; una pausa abierta por partida
CREATE UNIQUE INDEX turno_caja_un_abierto_por_caja ON turno_caja (caja_id) WHERE estado IN ('ABIERTO', 'EN_ARQUEO');
CREATE UNIQUE INDEX turno_caja_un_abierto_por_cajero ON turno_caja (cajero_id) WHERE estado IN ('ABIERTO', 'EN_ARQUEO');
CREATE UNIQUE INDEX jornada_una_abierta_por_sucursal ON jornada (sucursal_id) WHERE estado IN ('ABIERTA', 'REABIERTA');
CREATE UNIQUE INDEX sesion_mesa_una_activa_por_mesa ON sesion_mesa (mesa_id) WHERE estado IN ('EN_JUEGO', 'PAUSADA');
CREATE INDEX sesion_mesa_sucursal_activa ON sesion_mesa (sucursal_id) WHERE estado IN ('EN_JUEGO', 'PAUSADA');
CREATE UNIQUE INDEX pausa_una_abierta ON pausa_sesion (sesion_id) WHERE termina_en IS NULL;

-- -----------------------------------------------------------------------------
-- 3. Valores válidos
-- -----------------------------------------------------------------------------
ALTER TABLE turno_caja ADD CONSTRAINT turno_fondo_no_negativo CHECK (fondo_inicial >= 0);
ALTER TABLE conteo_caja_detalle ADD CONSTRAINT conteo_cantidad_no_negativa CHECK (cantidad >= 0);
ALTER TABLE movimiento_caja ADD CONSTRAINT movimiento_monto_positivo CHECK (monto > 0);
ALTER TABLE movimiento_caja ADD CONSTRAINT movimiento_sangria_con_par CHECK (
  tipo NOT IN ('SANGRIA_SALIDA', 'SANGRIA_ENTRADA') OR movimiento_par_id IS NOT NULL
);
ALTER TABLE pago ADD CONSTRAINT pago_monto_coherente CHECK (
  monto > 0 AND cambio >= 0 AND ajuste_redondeo BETWEEN -0.10 AND 0.10
  AND (monto_recibido IS NULL OR monto_recibido >= monto + cambio - ajuste_redondeo)
);
ALTER TABLE item_cuenta ADD CONSTRAINT item_cantidad_positiva CHECK (cantidad > 0);
ALTER TABLE item_cuenta ADD CONSTRAINT item_precio_valido CHECK (
  precio_unitario >= 0 AND descuento >= 0 AND subtotal >= 0 AND costo_unitario >= 0
);
ALTER TABLE item_cuenta ADD CONSTRAINT item_tipo_origen CHECK (
  (tipo = 'PRODUCTO' AND producto_id IS NOT NULL) OR (tipo = 'TIEMPO' AND sesion_mesa_id IS NOT NULL) OR tipo = 'SERVICIO'
);
ALTER TABLE descuento ADD CONSTRAINT descuento_valor_valido CHECK (
  monto >= 0 AND ((tipo = 'PORCENTAJE' AND valor > 0 AND valor <= 100) OR (tipo = 'MONTO' AND valor > 0))
);
ALTER TABLE cuenta ADD CONSTRAINT credito_con_cliente CHECK (estado <> 'CREDITO' OR cliente_id IS NOT NULL);
ALTER TABLE producto ADD CONSTRAINT producto_stock_no_negativo CHECK (NOT controla_stock OR stock_actual >= 0);
ALTER TABLE producto ADD CONSTRAINT producto_servicio_sin_stock CHECK (tipo <> 'SERVICIO' OR NOT controla_stock);
ALTER TABLE componente_producto ADD CONSTRAINT componente_no_es_si_mismo CHECK (producto_id <> componente_id);
ALTER TABLE movimiento_inventario ADD CONSTRAINT movimiento_signo CHECK (
  (tipo IN ('VENTA', 'ANULACION_COMPRA', 'AJUSTE_SALIDA', 'MERMA', 'CONSUMO_INTERNO') AND cantidad < 0)
  OR (tipo IN ('COMPRA', 'ANULACION_VENTA', 'AJUSTE_ENTRADA') AND cantidad > 0)
  OR tipo = 'CONTEO'
);
CREATE UNIQUE INDEX kardex_referencia_unica ON movimiento_inventario (tipo, referencia_tipo, referencia_id, producto_id)
  WHERE referencia_id IS NOT NULL AND tipo IN ('VENTA', 'ANULACION_VENTA', 'COMPRA', 'ANULACION_COMPRA');
ALTER TABLE compra ADD CONSTRAINT compra_saldo_valido CHECK (saldo >= 0 AND saldo <= total);
ALTER TABLE pago_proveedor ADD CONSTRAINT pago_proveedor_origen CHECK (
  (origen = 'CAJA' AND movimiento_caja_id IS NOT NULL AND cuenta_bancaria_id IS NULL)
  OR (origen = 'BANCO' AND cuenta_bancaria_id IS NOT NULL AND movimiento_caja_id IS NULL)
);
ALTER TABLE tarifa_franja ADD CONSTRAINT franja_dias_validos CHECK (
  cardinality(dias_semana) > 0 AND dias_semana <@ ARRAY[1, 2, 3, 4, 5, 6, 7]
);
ALTER TABLE pausa_sesion ADD CONSTRAINT pausa_rango CHECK (termina_en IS NULL OR termina_en > inicia_en);
ALTER TABLE reserva ADD CONSTRAINT reserva_duracion_valida CHECK (termina_en > inicia_en AND termina_en <= inicia_en + interval '24 hours');
ALTER TABLE reserva ADD CONSTRAINT sena_es_pago CHECK (
  (monto_sena = 0 AND pago_sena_id IS NULL) OR (monto_sena > 0 AND pago_sena_id IS NOT NULL)
);

-- Dos reservas vigentes no pueden ocupar la misma mesa a la misma hora
ALTER TABLE reserva ADD CONSTRAINT reserva_sin_solape
  EXCLUDE USING gist (mesa_id WITH =, tstzrange(inicia_en, termina_en, '[)') WITH &&)
  WHERE (estado IN ('PENDIENTE', 'CONFIRMADA'));

-- -----------------------------------------------------------------------------
-- 4. Registros inmutables: se anulan, no se editan ni se borran
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION impedir_cambios() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'La tabla % no admite % (registro inmutable)', TG_TABLE_NAME, TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER bitacora_inmutable BEFORE UPDATE OR DELETE ON bitacora FOR EACH ROW EXECUTE FUNCTION impedir_cambios();
CREATE TRIGGER intento_ingreso_inmutable BEFORE UPDATE OR DELETE ON intento_ingreso FOR EACH ROW EXECUTE FUNCTION impedir_cambios();
CREATE TRIGGER movimiento_inventario_inmutable BEFORE UPDATE OR DELETE ON movimiento_inventario FOR EACH ROW EXECUTE FUNCTION impedir_cambios();
CREATE TRIGGER pago_sin_borrado BEFORE DELETE ON pago FOR EACH ROW EXECUTE FUNCTION impedir_cambios();
CREATE TRIGGER movimiento_caja_sin_borrado BEFORE DELETE ON movimiento_caja FOR EACH ROW EXECUTE FUNCTION impedir_cambios();
CREATE TRIGGER arqueo_sin_borrado BEFORE DELETE ON arqueo FOR EACH ROW EXECUTE FUNCTION impedir_cambios();
CREATE TRIGGER cuenta_sin_borrado BEFORE DELETE ON cuenta FOR EACH ROW EXECUTE FUNCTION impedir_cambios();
CREATE TRIGGER item_cuenta_sin_borrado BEFORE DELETE ON item_cuenta FOR EACH ROW EXECUTE FUNCTION impedir_cambios();
CREATE TRIGGER comprobante_sin_borrado BEFORE DELETE ON comprobante FOR EACH ROW EXECUTE FUNCTION impedir_cambios();
CREATE TRIGGER compra_sin_borrado BEFORE DELETE ON compra FOR EACH ROW EXECUTE FUNCTION impedir_cambios();
CREATE TRIGGER compra_item_sin_borrado BEFORE DELETE ON compra_item FOR EACH ROW EXECUTE FUNCTION impedir_cambios();
CREATE TRIGGER pago_proveedor_sin_borrado BEFORE DELETE ON pago_proveedor FOR EACH ROW EXECUTE FUNCTION impedir_cambios();

-- Movimiento de caja: solo se puede marcar como anulado
CREATE OR REPLACE FUNCTION movimiento_caja_congelado() RETURNS trigger AS $$
BEGIN
  IF NEW.monto <> OLD.monto OR NEW.tipo <> OLD.tipo OR NEW.direccion <> OLD.direccion
     OR NEW.turno_id <> OLD.turno_id OR NEW.caja_id <> OLD.caja_id
     OR NEW.caja_destino_id IS DISTINCT FROM OLD.caja_destino_id THEN
    RAISE EXCEPTION 'Movimiento de caja inmutable; anúlalo con motivo';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER movimiento_caja_congelado BEFORE UPDATE ON movimiento_caja FOR EACH ROW EXECUTE FUNCTION movimiento_caja_congelado();

-- Pago: los importes no cambian; solo transiciones válidas de estado
CREATE OR REPLACE FUNCTION pago_congelado() RETURNS trigger AS $$
BEGIN
  IF NEW.monto <> OLD.monto OR NEW.cuenta_id <> OLD.cuenta_id OR NEW.turno_id <> OLD.turno_id
     OR NEW.metodo_pago_id <> OLD.metodo_pago_id OR NEW.monto_recibido IS DISTINCT FROM OLD.monto_recibido
     OR NEW.cambio <> OLD.cambio OR NEW.ajuste_redondeo <> OLD.ajuste_redondeo THEN
    RAISE EXCEPTION 'El pago no se edita; se revierte';
  END IF;
  IF NOT (OLD.estado = NEW.estado
          OR (OLD.estado = 'PENDIENTE' AND NEW.estado IN ('CONFIRMADO', 'RECHAZADO'))
          OR (OLD.estado = 'CONFIRMADO' AND NEW.estado = 'REVERTIDO')) THEN
    RAISE EXCEPTION 'Transición de pago inválida: % → %', OLD.estado, NEW.estado;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER pago_congelado BEFORE UPDATE ON pago FOR EACH ROW EXECUTE FUNCTION pago_congelado();

-- Ítem: solo ACTIVO → ANULADO; cantidad y precio fijos
CREATE OR REPLACE FUNCTION item_cuenta_congelado() RETURNS trigger AS $$
BEGIN
  IF NEW.cantidad <> OLD.cantidad OR NEW.precio_unitario <> OLD.precio_unitario OR NEW.cuenta_id <> OLD.cuenta_id
     OR NEW.producto_id IS DISTINCT FROM OLD.producto_id
     OR (NEW.subtotal <> OLD.subtotal AND OLD.tipo <> 'TIEMPO') THEN
    RAISE EXCEPTION 'El ítem no se edita; se anula y se agrega otro';
  END IF;
  IF OLD.estado = 'ANULADO' AND NEW.estado <> 'ANULADO' THEN
    RAISE EXCEPTION 'Un ítem anulado no se reactiva';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER item_cuenta_congelado BEFORE UPDATE ON item_cuenta FOR EACH ROW EXECUTE FUNCTION item_cuenta_congelado();

-- Comprobante: número, total y contenido fijos; el CUF se llena una sola vez
CREATE OR REPLACE FUNCTION comprobante_congelado() RETURNS trigger AS $$
BEGIN
  IF NEW.numero <> OLD.numero OR NEW.total <> OLD.total OR NEW.cuenta_id <> OLD.cuenta_id
     OR NEW.sucursal_id <> OLD.sucursal_id OR NEW.tipo <> OLD.tipo OR NEW.contenido <> OLD.contenido
     OR (OLD.cuf IS NOT NULL AND NEW.cuf IS DISTINCT FROM OLD.cuf) THEN
    RAISE EXCEPTION 'El comprobante emitido no se modifica; se anula o se emite nota de crédito';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER comprobante_congelado BEFORE UPDATE ON comprobante FOR EACH ROW EXECUTE FUNCTION comprobante_congelado();

-- Arqueo aprobado: no cambia
CREATE OR REPLACE FUNCTION arqueo_aprobado_congelado() RETURNS trigger AS $$
BEGIN
  IF OLD.estado = 'APROBADO' THEN
    RAISE EXCEPTION 'Arqueo aprobado: para corregir, reabre el turno (nueva versión)';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER arqueo_aprobado_congelado BEFORE UPDATE ON arqueo FOR EACH ROW EXECUTE FUNCTION arqueo_aprobado_congelado();

-- -----------------------------------------------------------------------------
-- 5. Coherencia operativa
-- -----------------------------------------------------------------------------

-- No se cobra ni se mueve efectivo en un turno que no está ABIERTO,
-- ni sobre una cuenta cobrada/anulada; el pago hereda la jornada del turno
CREATE OR REPLACE FUNCTION pago_solo_turno_abierto() RETURNS trigger AS $$
DECLARE v_estado_turno estado_turno; v_jornada uuid; v_estado_cuenta estado_cuenta;
BEGIN
  SELECT estado, jornada_id INTO v_estado_turno, v_jornada FROM turno_caja WHERE id = NEW.turno_id;
  IF v_estado_turno IS DISTINCT FROM 'ABIERTO' THEN
    RAISE EXCEPTION 'No se cobra sobre un turno en estado %', v_estado_turno;
  END IF;
  IF NEW.jornada_id <> v_jornada THEN
    RAISE EXCEPTION 'La jornada del pago debe ser la del turno';
  END IF;
  SELECT estado INTO v_estado_cuenta FROM cuenta WHERE id = NEW.cuenta_id;
  IF v_estado_cuenta NOT IN ('ABIERTA', 'CREDITO') THEN
    RAISE EXCEPTION 'La cuenta está %', v_estado_cuenta;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER pago_solo_turno_abierto BEFORE INSERT ON pago FOR EACH ROW EXECUTE FUNCTION pago_solo_turno_abierto();

CREATE OR REPLACE FUNCTION movimiento_solo_turno_abierto() RETURNS trigger AS $$
DECLARE v_estado estado_turno;
BEGIN
  SELECT estado INTO v_estado FROM turno_caja WHERE id = NEW.turno_id;
  IF v_estado IS DISTINCT FROM 'ABIERTO' THEN
    RAISE EXCEPTION 'No se registran movimientos en un turno en estado %', v_estado;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER movimiento_solo_turno_abierto BEFORE INSERT ON movimiento_caja FOR EACH ROW EXECUTE FUNCTION movimiento_solo_turno_abierto();

CREATE OR REPLACE FUNCTION item_solo_cuenta_abierta() RETURNS trigger AS $$
DECLARE v_estado estado_cuenta;
BEGIN
  SELECT estado INTO v_estado FROM cuenta WHERE id = NEW.cuenta_id;
  IF v_estado IS DISTINCT FROM 'ABIERTA' THEN
    RAISE EXCEPTION 'No se agregan ítems a una cuenta en estado %', v_estado;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER item_solo_cuenta_abierta BEFORE INSERT ON item_cuenta FOR EACH ROW EXECUTE FUNCTION item_solo_cuenta_abierta();

-- Doble cobro: los pagos confirmados de una cuenta no superan su total (+10 ctvs de redondeo).
-- Se revisa al final de la transacción, con la cuenta bloqueada.
CREATE OR REPLACE FUNCTION pago_no_supera_total() RETURNS trigger AS $$
DECLARE v_total numeric; v_pagado numeric;
BEGIN
  SELECT total INTO v_total FROM cuenta WHERE id = NEW.cuenta_id FOR UPDATE;
  SELECT COALESCE(SUM(monto), 0) INTO v_pagado FROM pago
   WHERE cuenta_id = NEW.cuenta_id AND estado = 'CONFIRMADO';
  IF v_pagado > v_total + 0.10 THEN
    RAISE EXCEPTION 'Los pagos confirmados (%) superan el total de la cuenta (%)', v_pagado, v_total;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;
CREATE CONSTRAINT TRIGGER pago_no_supera_total AFTER INSERT OR UPDATE ON pago
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION pago_no_supera_total();

-- Pendiente (fase de seguridad): Row Level Security por sucursal con
-- SET LOCAL app.sucursal_id en cada transacción, como segunda barrera.
