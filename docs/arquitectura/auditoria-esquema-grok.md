# Auditoría del esquema de base de datos

> Auditor: Grok 4.7 (xAI), 2026-11-28. Aplicada por Claude en el commit siguiente, salvo lo marcado como pendiente: punto de venta SIAT y rangos de numeración para operar sin internet (hallazgos 5 y 6), hora del dispositivo vs. hora de recepción (19), tope de fiado en la base (20, se valida en el servicio) y anti-ciclo de recetas (9, se valida en el servicio).

## Crítico

### 1. Las FK no anclan organización ni sucursal
**Modelo/campo:** `TurnoCaja.caja_id` / `jornada_id` / `sucursal_id`; `UsuarioSucursal.rol_id`; `Cuenta.cliente_id` / `turno_id` / `jornada_id` / `reserva_id`; `ItemCuenta.producto_id`; `Pago.turno_id` / `metodo_pago_id` / `cuenta_bancaria_id`; `SesionMesa.mesa_id`; `Mesa.zona_id` / `tarifa_id` / `imagen_id`; `Usuario.organizacion_id` / `es_admin_plataforma`. También faltan `sucursal_id` en `Pago`, `ItemCuenta`, `SesionMesa`, `MovimientoCaja`, `Arqueo`, `Descuento`, `Lote`, `CompraItem`.
**Problema:** Cada FK apunta solo al `id`. Un turno puede mezclar caja de la sucursal A, jornada de la B y `sucursal_id` de la C. Un ítem puede descontar un producto de otra sucursal. Un usuario de la org A puede recibir un rol de la org B. No hay `CHECK` de que el admin de plataforma sea exactamente el usuario con `organizacion_id` nulo. El RLS anunciado no se puede escribir en las tablas hijas: no tienen `sucursal_id`.
**Consecuencia:** Un error de API cruza cajas, stock y roles entre dueños. El reporte de un cliente muestra ventas de otro. El segundo cerco de aislamiento no tiene columna sobre la que apoyarse.
**Corrección:**
```sql
CREATE UNIQUE INDEX caja_id_sucursal ON caja (id, sucursal_id);
CREATE UNIQUE INDEX jornada_id_sucursal ON jornada (id, sucursal_id);
ALTER TABLE turno_caja
  ADD CONSTRAINT turno_caja_misma_sucursal
  FOREIGN KEY (sucursal_id, caja_id) REFERENCES caja (sucursal_id, id),
  ADD CONSTRAINT turno_jornada_misma_sucursal
  FOREIGN KEY (sucursal_id, jornada_id) REFERENCES jornada (sucursal_id, id);

ALTER TABLE usuario ADD CONSTRAINT usuario_admin_o_tenant CHECK (
  (es_admin_plataforma AND organizacion_id IS NULL)
  OR (NOT es_admin_plataforma AND organizacion_id IS NOT NULL)
);
```
```prisma
// Mismo patrón @@unique([id, sucursal_id]) y FK compuesta en:
// Cuenta → jornada, turno, cliente, reserva, cuenta_origen
// SesionMesa → mesa; ItemCuenta → producto; Pago → turno y cuenta_bancaria
// Mesa → zona y tarifa; Reserva → mesa y cliente; Compra → proveedor
// UsuarioSucursal: agregar organizacion_id y FK
//   (organizacion_id, usuario_id) → usuario (organizacion_id, id)
//   (organizacion_id, rol_id) → rol (organizacion_id, id)
//   (organizacion_id, sucursal_id) → sucursal (organizacion_id, id)
```
Agregar `sucursal_id` (y la FK compuesta) en `Pago`, `ItemCuenta`, `SesionMesa`, `MovimientoCaja`, `Arqueo`, `Descuento`, `Lote` y `CompraItem`.

### 2. El libro se puede reescribir
**Modelo/campo:** `Pago.monto` / `turno_id` / `cuenta_id`; `ItemCuenta.cantidad` / `precio_unitario` / `cuenta_id`; `MovimientoInventario` (el trigger solo bloquea `DELETE`); `MovimientoCaja.turno_id`; `Comprobante.total` / `numero` / `cuf`; `Arqueo` aprobado.
**Problema:** `pago_sin_borrado`, `item_cuenta_sin_borrado` y `movimiento_inventario_sin_borrado` solo impiden `DELETE`. `movimiento_caja_monto_fijo` congela monto, tipo y dirección, pero deja cambiar `turno_id` y `caja_destino_id`. No hay trigger en `comprobante` ni en `arqueo`.
**Consecuencia:** Después del Z se mueve un pago a otro turno, se cambia el precio de un ítem o se reescribe el kardex. `stock_actual` y `hash_reporte` dejan de probar nada. Una factura ya armada cambia de total sin nota de crédito.
**Corrección:**
```sql
CREATE OR REPLACE FUNCTION movimiento_caja_monto_fijo() RETURNS trigger AS $$
BEGIN
  IF NEW.monto <> OLD.monto OR NEW.tipo <> OLD.tipo OR NEW.direccion <> OLD.direccion
     OR NEW.turno_id <> OLD.turno_id
     OR NEW.caja_destino_id IS DISTINCT FROM OLD.caja_destino_id
     OR NEW.movimiento_par_id IS DISTINCT FROM OLD.movimiento_par_id THEN
    RAISE EXCEPTION 'Movimiento de caja inmutable; anúlalo con otro registro';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER movimiento_inventario_sin_borrado ON movimiento_inventario;
CREATE TRIGGER movimiento_inventario_inmutable
  BEFORE UPDATE OR DELETE ON movimiento_inventario
  FOR EACH ROW EXECUTE FUNCTION impedir_cambios();

CREATE OR REPLACE FUNCTION pago_congelado() RETURNS trigger AS $$
BEGIN
  IF NEW.monto <> OLD.monto OR NEW.cuenta_id <> OLD.cuenta_id
     OR NEW.turno_id <> OLD.turno_id OR NEW.metodo_pago_id <> OLD.metodo_pago_id
     OR NEW.monto_recibido IS DISTINCT FROM OLD.monto_recibido
     OR NEW.cambio <> OLD.cambio OR NEW.ajuste_redondeo <> OLD.ajuste_redondeo THEN
    RAISE EXCEPTION 'El pago no se edita; se revierte';
  END IF;
  IF NOT (
    OLD.estado = NEW.estado
    OR (OLD.estado = 'PENDIENTE' AND NEW.estado IN ('CONFIRMADO', 'RECHAZADO'))
    OR (OLD.estado = 'CONFIRMADO' AND NEW.estado = 'REVERTIDO')
  ) THEN
    RAISE EXCEPTION 'Transición de pago inválida';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER pago_congelado BEFORE UPDATE ON pago
  FOR EACH ROW EXECUTE FUNCTION pago_congelado();
```
El mismo congelamiento para `ItemCuenta` (solo `ACTIVO → ANULADO` y columnas `anulado_*`) y para `Arqueo` cuando `OLD.estado = 'APROBADO'`. En `Comprobante`, prohibir cambiar `numero`, `total`, `cuenta_id`, `sucursal_id`, `tipo` y `contenido`; `cuf` solo se puede llenar una vez (`OLD.cuf IS NULL`).

### 3. Doble cobro
**Modelo/campo:** `Cuenta.saldo` / `total_pagado`; `Pago.estado` (`@default(CONFIRMADO)`); `Pago.referencia` / `cuenta_bancaria_id`; `Pago.es_cobro_de_fiado`; `pago_monto_no_negativo`.
**Problema:** Dos cobros concurrentes leen el mismo saldo y ambos insertan. Nada exige `SUM(pagos confirmados) <= total`. La referencia bancaria no es única. El default confirma QR y tarjeta, en contra del comentario del enum. `es_cobro_de_fiado` es un segundo pago que se suma al fiado original. Se puede guardar `monto` 100 con `monto_recibido` 10.
**Consecuencia:** La cuenta figura cobrada dos veces, el mismo QR abona dos cuentas, o el arqueo da por recibido un pago que el banco nunca confirmó. El cobro del fiado infla la venta del día.
**Corrección:**
```prisma
estado EstadoPago @default(PENDIENTE)
liquida_pago_id String? @db.Uuid
```
```sql
ALTER TABLE pago DROP CONSTRAINT pago_monto_no_negativo;
ALTER TABLE pago ADD CONSTRAINT pago_monto_coherente CHECK (
  monto > 0 AND cambio >= 0
  AND ajuste_redondeo BETWEEN -0.10 AND 0.10
  AND (monto_recibido IS NULL OR monto_recibido >= monto + cambio - ajuste_redondeo)
  AND (es_cobro_de_fiado = (liquida_pago_id IS NOT NULL))
);
CREATE UNIQUE INDEX pago_referencia_bancaria_unica
  ON pago (cuenta_bancaria_id, referencia)
  WHERE referencia IS NOT NULL AND estado <> 'RECHAZADO';

CREATE OR REPLACE FUNCTION pago_no_supera_total() RETURNS trigger AS $$
DECLARE v_total numeric; v_pagado numeric;
BEGIN
  SELECT total INTO v_total FROM cuenta WHERE id = NEW.cuenta_id FOR UPDATE;
  SELECT COALESCE(SUM(monto), 0) INTO v_pagado FROM pago
   WHERE cuenta_id = NEW.cuenta_id AND estado = 'CONFIRMADO' AND liquida_pago_id IS NULL;
  IF v_pagado > v_total + 0.10 THEN
    RAISE EXCEPTION 'Pagos confirmados (%) superan el total (%)', v_pagado, v_total;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;
CREATE CONSTRAINT TRIGGER pago_no_supera_total
  AFTER INSERT OR UPDATE ON pago
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION pago_no_supera_total();
```
El `UPDATE` de saldo tiene que ser atómico: `UPDATE cuenta SET total_pagado = total_pagado + $1, saldo = saldo - $1, version = version + 1 WHERE id = $2 AND estado IN ('ABIERTA','CREDITO') AND saldo >= $1`. Un método con `requiere_conciliacion` no puede insertarse en estado distinto de `PENDIENTE`.

### 4. Cerrar turno, jornada o cuenta no cierra nada
**Modelo/campo:** `Pago.turno_id`; `MovimientoCaja.turno_id`; `Cuenta.estado`; `Jornada.estado`.
**Problema:** Los índices parciales impiden dos turnos abiertos, pero no impiden insertar un pago o una sangría con el turno ya `CERRADO` o `EN_ARQUEO`. Tampoco impiden ítems o pagos sobre una cuenta `COBRADA` o `ANULADA`, ni movimientos de una jornada `CERRADA`. `hash_reporte` no bloquea la tabla.
**Consecuencia:** El Z ya impreso deja de coincidir con la base. El ciego del arqueo cambia mientras el cajero cuenta. Una cuenta cobrada sigue recibiendo consumos.
**Corrección:**
```sql
CREATE OR REPLACE FUNCTION pago_solo_turno_abierto() RETURNS trigger AS $$
DECLARE e estado_turno; ec estado_cuenta; ej estado_jornada;
BEGIN
  SELECT estado INTO e FROM turno_caja WHERE id = NEW.turno_id;
  IF e IS DISTINCT FROM 'ABIERTO' THEN
    RAISE EXCEPTION 'No se cobra sobre un turno %', e;
  END IF;
  SELECT c.estado, j.estado INTO ec, ej
    FROM cuenta c JOIN jornada j ON j.id = c.jornada_id WHERE c.id = NEW.cuenta_id;
  IF ec NOT IN ('ABIERTA', 'CREDITO') OR ej = 'CERRADA' THEN
    RAISE EXCEPTION 'Cuenta o jornada cerrada';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER pago_solo_turno_abierto BEFORE INSERT ON pago
  FOR EACH ROW EXECUTE FUNCTION pago_solo_turno_abierto();
```
El mismo predicado `turno.estado = 'ABIERTO'` en `BEFORE INSERT` de `movimiento_caja`. En `item_cuenta`, rechazar el insert si `cuenta.estado <> 'ABIERTA'`.

### 5. La numeración no sirve ni offline ni para el SIN
**Modelo/campo:** `Correlativo`; `Comprobante.@@unique([sucursal_id, tipo, numero])`; `Cuenta.numero`; `TurnoCaja.numero`; `Compra.numero`; `TipoCorrelativo` (no tiene nota de crédito ni de débito). `Caja.codigo_punto_venta_sin`.
**Problema:** Un contador por sucursal, incrementado en el servidor, no se puede repartir entre dispositivos sin internet. El único de `numero` hace fallar la sincronización del segundo dispositivo. El SIN numera por NIT + código de sucursal + punto de venta + tipo de documento sector, no por sucursal ni por gaveta. Dos cajas con código SIN distinto no pueden compartir la secuencia de `FACTURA`. No hay secuencia para `NOTA_CREDITO`. Nada obliga a tomar el número desde `Correlativo`.
**Consecuencia:** Dos tablets offline emiten la factura 145. El paquete es rechazado, o dos puntos de venta anulan la secuencia legal. La nota de crédito pisa el número de la factura.
**Corrección:** sacar el número fiscal de `Caja` y colgarlo de un punto de venta. Reservar rangos por dispositivo antes de salir de línea:
```prisma
model PuntoVenta {
  id           String  @id @default(uuid(7)) @db.Uuid
  sucursal_id  String  @db.Uuid
  codigo_sin   Int     @db.SmallInt
  nombre       String  @db.VarChar(60)
  @@unique([sucursal_id, codigo_sin])
  @@unique([id, sucursal_id])
  @@map("punto_venta")
}
model RangoNumeracion {
  id             String          @id @default(uuid(7)) @db.Uuid
  sucursal_id    String          @db.Uuid
  dispositivo_id String          @db.Uuid
  punto_venta_id String?         @db.Uuid
  tipo           TipoCorrelativo
  desde          Int
  hasta          Int
  siguiente      Int
  @@map("rango_numeracion")
}
```
```sql
ALTER TABLE rango_numeracion ADD CONSTRAINT rango_valido CHECK (
  desde > 0 AND hasta >= desde AND siguiente BETWEEN desde AND hasta + 1
);
ALTER TABLE rango_numeracion ADD CONSTRAINT rango_sin_solape
  EXCLUDE USING gist (
    sucursal_id WITH =,
    COALESCE(punto_venta_id, '00000000-0000-0000-0000-000000000000'::uuid) WITH =,
    tipo WITH =,
    int4range(desde, hasta, '[]') WITH &&
  );
```
Agregar `NOTA_CREDITO` y `NOTA_DEBITO` a `TipoCorrelativo`. `Comprobante.punto_venta_id` obligatorio si `tipo <> 'TICKET'`, con `@@unique([punto_venta_id, tipo, numero])` en lugar de `@@unique([sucursal_id, tipo, numero])`. El `INSERT` del comprobante debe consumir `rango_numeracion.siguiente` en la misma transacción.

### 6. No hay dónde persistir una factura SIAT
**Modelo/campo:** `Comprobante` (`estado`, `cuf`, `cufd`, `evento_significativo`, `codigo_punto_venta_sin`); `Integracion.configuracion_cifrada`; `Sucursal.nit`; `Producto`; `UnidadMedida`; `MetodoPago`; `ItemCuenta`.
**Problema:** `EstadoComprobante` mezcla ticket (`EMITIDO`) y ciclo SIN (`ACEPTADA`, `CONTINGENCIA`): una fila no puede estar emitida en local y pendiente en Impuestos. No existen CUIS, CUFD con vencimiento, evento significativo, CAFC, paquete offline ni catálogos del SIN. La credencial es un texto por organización, y el CUFD es por punto de venta y vence cada día. `Sucursal.nit` compite con `Organizacion.nit`. El ítem no guarda código de producto, unidad ni actividad. `cuf` no es único y cabe justo en `VarChar(100)`.
**Consecuencia:** No se puede facturar fuera de línea, reintentar un rechazo, anular con código de motivo ni armar el XML. Dos sucursales no pueden tener CUFD distintos. El día que el SIN cambia un catálogo no hay tabla que actualizar.
**Corrección:**
```prisma
enum EstadoFiscal {
  NO_ENVIADA
  PENDIENTE
  ACEPTADA
  RECHAZADA
  CONTINGENCIA
  ANULADA_SIN
  @@map("estado_fiscal")
}
model CredencialPuntoVenta {
  id              String    @id @default(uuid(7)) @db.Uuid
  punto_venta_id  String    @unique @db.Uuid
  cuis            String?   @db.VarChar(80)
  cufd            String?   @db.VarChar(255)
  codigo_control  String?   @db.VarChar(80)
  cufd_vence_en   DateTime? @db.Timestamptz(6)
  @@map("credencial_punto_venta")
}
model EventoSignificativo {
  id               String    @id @default(uuid(7)) @db.Uuid
  punto_venta_id   String    @db.Uuid
  codigo           Int
  cufd_evento      String    @db.VarChar(255)
  cafc             String?   @db.VarChar(50)
  inicia_en        DateTime  @db.Timestamptz(6)
  termina_en       DateTime? @db.Timestamptz(6)
  codigo_recepcion String?   @db.VarChar(100)
  @@map("evento_significativo")
}
```
En `Comprobante`: separar `estado_local` y `estado_fiscal`; agregar `punto_venta_id`, `tipo_emision`, `tipo_factura`, `codigo_documento_sector`, `codigo_motivo_anulacion`, `cafc`, `evento_id`, `correo_cliente`; `cuf String? @unique @db.VarChar(255)`. Quitar `Sucursal.nit` y emitir con `Organizacion.nit`. En `Producto`, `codigo_producto_sin` y `actividad_economica`. En `UnidadMedida` y `MetodoPago`, `codigo_sin Int`. El detalle fiscal va en filas insert-only (`comprobante_detalle`), no solo en `contenido Json`.

### 7. La idempotencia es global y no ata a la fila de negocio
**Modelo/campo:** `ClaveIdempotencia.clave` (`@id`); `sucursal_id` y `dispositivo_id` sin FK. `Pago`, `Cuenta`, `MovimientoCaja` y `MovimientoInventario` no tienen clave propia.
**Problema:** La PK es un `VarChar(80)` de todo el sistema, no un UUID obligatorio. No hay FK a sucursal ni dispositivo. La tabla guarda la respuesta, pero el pago no tiene esa clave: si el insert de negocio confirma y el de la clave no, el reintento duplica.
**Consecuencia:** La clave `cobro-1` del dispositivo de una sucursal bloquea al resto de clientes y, si el API busca solo por `clave`, les devuelve la respuesta de otro. Un timeout en el cobro genera un segundo pago.
**Corrección:**
```prisma
model ClaveIdempotencia {
  sucursal_id    String   @db.Uuid
  clave          String   @db.VarChar(80)
  dispositivo_id String?  @db.Uuid
  hash_solicitud String   @db.Char(64)
  sucursal       Sucursal @relation(fields: [sucursal_id], references: [id])
  @@id([sucursal_id, clave])
  @@map("clave_idempotencia")
}
// En Pago, Cuenta, MovimientoCaja, MovimientoInventario, Comprobante:
clave_idempotencia String @db.VarChar(80)
@@unique([sucursal_id, clave_idempotencia])
```
Misma transacción para la fila de negocio y la clave. Si llega la misma clave con otro `hash_solicitud`, rechazar. No devolver `respuesta` si `sucursal_id` no es el del dispositivo.

## Alto

### 8. La sangría no tiene caja afectada
**Modelo/campo:** `MovimientoCaja.turno_id`, `direccion`, `caja_destino_id`, `movimiento_par_id`. No existe `caja_id`.
**Problema:** Las dos piernas de la sangría caben en el turno del cajero. La fórmula del encabezado suma las que entran y resta las que salen. No hay `CHECK` de montos iguales, direcciones opuestas ni cajas distintas. `SANGRIA_ENTRADA` puede no tener par (`movimiento_par_id` es opcional).
**Consecuencia:** La salida y la entrada se anulan en el esperado y la gaveta parece cuadrar después de haber sacado el efectivo. La caja fuerte no tiene saldo consultable.
**Corrección:**
```prisma
caja_id String @db.Uuid
caja    Caja   @relation("movimiento_caja_afectada", fields: [sucursal_id, caja_id], references: [sucursal_id, id])
```
```sql
-- por cada fila SANGRIA_*: par obligatorio, monto igual, dirección opuesta, caja_id distinta
-- SALIDA.caja_id = turno.caja_id; ENTRADA.caja_id = caja_destino_id
```
El esperado del turno filtra `caja_id = turno.caja_id`, no todas las filas del `turno_id`.

### 9. Stock y kardex sin guarda de concurrencia ni de producto
**Modelo/campo:** `Producto.stock_actual`; `MovimientoInventario.cantidad` / `referencia_id`; `Lote.compra_item_id @unique`; `Lote.producto_id`; `CompraItem.presentacion_id`; `ComponenteProducto`; `Producto.controla_stock`.
**Problema:** `stock_actual` está justificado, pero no hay `CHECK`, ni bloqueo, ni unicidad de la referencia de venta. El kardex admite cualquier signo. `compra_item_id @unique` impide dos vencimientos por línea y no obliga a que el lote sea del mismo producto. `presentacion_id` puede ser la caja ×24 de otro producto. Un `SERVICIO` nace con `controla_stock = true`. No hay anti-ciclo en la receta.
**Consecuencia:** Dos ventas del último trago dejan el stock en −1 o pierden una salida, según quién escriba último. Una compra de cerveza ingresa gaseosa, o multiplica el stock por el factor de otra presentación. Un combo recursivo no termina de descontar.
**Corrección:**
```sql
ALTER TABLE producto ADD CONSTRAINT producto_stock_no_negativo
  CHECK (NOT controla_stock OR stock_actual >= 0);
ALTER TABLE producto ADD CONSTRAINT producto_servicio_sin_stock
  CHECK (tipo <> 'SERVICIO' OR NOT controla_stock);
ALTER TABLE movimiento_inventario ADD CONSTRAINT movimiento_signo CHECK (
  (tipo IN ('VENTA','ANULACION_COMPRA','AJUSTE_SALIDA','MERMA','CONSUMO_INTERNO') AND cantidad < 0)
  OR (tipo IN ('COMPRA','ANULACION_VENTA','AJUSTE_ENTRADA') AND cantidad > 0)
  OR tipo = 'CONTEO'
);
CREATE UNIQUE INDEX kardex_venta_idempotente
  ON movimiento_inventario (tipo, referencia_tipo, referencia_id, producto_id)
  WHERE referencia_id IS NOT NULL
    AND tipo IN ('VENTA','ANULACION_VENTA','COMPRA','ANULACION_COMPRA');
```
```prisma
model Presentacion { @@unique([id, producto_id]) }
model CompraItem {
  presentacion Presentacion? @relation(fields: [presentacion_id, producto_id], references: [id, producto_id])
  @@unique([id, producto_id])
}
model Lote {
  compra_item CompraItem? @relation(fields: [compra_item_id, producto_id], references: [id, producto_id])
}
```
Quitar `@unique` de `Lote.compra_item_id`. El descuento de stock va en la misma transacción, con `SELECT … FOR UPDATE` de `producto`, y rechaza si `controla_stock` y el saldo quedaría negativo. Trigger que impida `componente_id = producto_id` o un ciclo.

### 10. Faltan los índices de las consultas que el sistema va a hacer todo el día
**Modelo/campo:** `Cuenta.jornada_id` y `turno_id`; `Pago` (sin `jornada_id`); `Mesa.zona_id`; `SesionMesa` (sin `sucursal_id`); `Comprobante.cuenta_id`; `Bitacora.organizacion_id`.
**Problema:** `Cuenta` no indexa `jornada_id` ni `turno_id`. El pago no sabe a qué jornada pertenece: si la mesa cruza el corte, la venta queda en la jornada de apertura y el efectivo en el turno siguiente. El salón en vivo no puede filtrar partidas activas por sucursal sin join, ni listar la zona por `orden`. Confirmar un QR no tiene índice por cuenta bancaria y estado.
**Consecuencia:** El reporte del día y el arqueo recorren las cuentas de todos los tenants. El Z de caja y el de ventas no cuadran cuando la partida pasa de las 06:00. El cobro QR barre `pago`.
**Corrección:**
```prisma
// Cuenta
@@index([jornada_id, estado])
@@index([turno_id, estado])
// Pago: agregar jornada_id y FK compuesta (sucursal_id, jornada_id) → jornada
@@index([jornada_id, estado])
@@index([cuenta_bancaria_id, estado])
// Mesa
@@index([sucursal_id, zona_id, orden])
// Comprobante
@@index([cuenta_id])
@@index([sucursal_id, estado_fiscal, emitido_en])
// Bitacora
@@index([organizacion_id, fecha])
```
```sql
CREATE INDEX sesion_mesa_sucursal_activa
  ON sesion_mesa (sucursal_id)
  WHERE estado IN ('EN_JUEGO', 'PAUSADA');
```
Trigger: `pago.jornada_id = turno.jornada_id` y `pago.sucursal_id = cuenta.sucursal_id`.

### 11. Dos reservas ocupan la misma mesa a la misma hora
**Modelo/campo:** `Reserva.mesa_id`, `inicia_en`, `duracion_minutos`, `estado`.
**Problema:** Solo hay índices. No hay exclusión de solape ni `CHECK` de duración. `CANCELADA` y `NO_ASISTIO` no deberían bloquear, pero `PENDIENTE` y `CONFIRMADA` sí.
**Consecuencia:** Dos señas para la mesa 3 a las 21:00. El salón muestra una y el cliente que llegó segundo ya pagó.
**Corrección:**
```sql
ALTER TABLE reserva ADD CONSTRAINT reserva_duracion_valida
  CHECK (duracion_minutos > 0 AND duracion_minutos <= 1440);
ALTER TABLE reserva ADD COLUMN periodo tstzrange
  GENERATED ALWAYS AS (
    tstzrange(inicia_en, inicia_en + make_interval(mins => duracion_minutos), '[)')
  ) STORED;
ALTER TABLE reserva ADD CONSTRAINT reserva_sin_solape
  EXCLUDE USING gist (mesa_id WITH =, periodo WITH &&)
  WHERE (estado IN ('PENDIENTE', 'CONFIRMADA'));
```

### 12. La seña no es un pago
**Modelo/campo:** `Reserva.monto_sena`. No hay `pago_id`.
**Problema:** El efectivo esperado no menciona reservas. La seña es un decimal suelto, no un `Pago` del turno.
**Consecuencia:** El billete está en la gaveta y el arqueo lo marca como faltante. O se anota además un ingreso manual y, al abrir la mesa, se cobra otra vez.
**Corrección:**
```prisma
pago_sena_id String? @unique @db.Uuid
pago_sena    Pago?   @relation(fields: [pago_sena_id], references: [id])
```
```sql
ALTER TABLE reserva ADD CONSTRAINT sena_es_pago CHECK (
  (monto_sena = 0 AND pago_sena_id IS NULL)
  OR (monto_sena > 0 AND pago_sena_id IS NOT NULL)
);
```
Al cumplir la reserva, ese pago se aplica a la `Cuenta` (o se referencia como anticipo); no se crea un segundo cobro por el mismo monto.

### 13. La unicidad de identidad no se cumple
**Modelo/campo:** `Persona.@@unique([organizacion_id, tipo_documento, numero_documento, complemento])`; `Cliente` (solo índices); `Usuario.correo @unique`.
**Problema:** En PostgreSQL los `NULL` no chocan. Dos personas con el mismo CI y `complemento` nulo pasan. `Cliente` no tiene único de documento. `Usuario.correo` distingue mayúsculas y sigue ocupado después de `eliminado_en`.
**Consecuencia:** Dos fichas de empleado, dos créditos y dos razones sociales para el mismo NIT. `Admin@x.com` y `admin@x.com` son dos usuarios. La factura sale a nombre del registro equivocado.
**Corrección:** quitar el `@@unique` de `Persona` y el `@unique` de `Usuario.correo`.
```sql
CREATE UNIQUE INDEX persona_documento_unico
  ON persona (organizacion_id, tipo_documento, numero_documento, COALESCE(complemento, ''))
  WHERE numero_documento IS NOT NULL;
CREATE UNIQUE INDEX cliente_documento_unico
  ON cliente (sucursal_id, tipo_documento, numero_documento, COALESCE(complemento, ''))
  WHERE numero_documento IS NOT NULL AND eliminado_en IS NULL;
CREATE UNIQUE INDEX usuario_correo_unico
  ON usuario (lower(correo))
  WHERE correo IS NOT NULL AND eliminado_en IS NULL;
```

### 14. NIT y códigos SIN repetibles
**Modelo/campo:** `Organizacion.nit`; `Sucursal.codigo_sucursal_sin`; `Caja.codigo_punto_venta_sin`.
**Problema:** Ninguno es único. El NIT de la sucursal, además, no debería existir (hallazgo 6).
**Consecuencia:** Dos dueños cargan el mismo NIT, o dos sucursales envían código 0. El CUF sale mal y el SIN rechaza el NIT entero, o las facturas quedan asignadas a otra casa.
**Corrección:**
```sql
CREATE UNIQUE INDEX organizacion_nit_unico
  ON organizacion (nit) WHERE nit IS NOT NULL;
CREATE UNIQUE INDEX sucursal_codigo_sin_unico
  ON sucursal (organizacion_id, codigo_sucursal_sin)
  WHERE codigo_sucursal_sin IS NOT NULL;
```
El código de punto de venta único vive en `PuntoVenta` (hallazgo 5), no en cada gaveta. `TESORERIA` no lleva código SIN.

### 15. Una compra se puede borrar y el pago al proveedor no se puede anular
**Modelo/campo:** `Compra` (sin trigger de borrado); `CompraItem` `onDelete: Cascade`; `Compra.saldo`; `PagoProveedor` (sin estado ni `cuenta_bancaria_id`).
**Problema:** Si el producto no maneja lote, borrar la compra borra las líneas y deja `stock_actual` inflado. `PagoProveedor` no tiene anulación. Con `origen = BANCO` no hay cuenta de la que salió el dinero. `saldo` no tiene tope.
**Consecuencia:** Desaparece el costo de una compra ya ingresada al kardex. Un pago a proveedor por transferencia no entra en la conciliación y no se puede reversar sin borrar la fila.
**Corrección:**
```prisma
// CompraItem: quitar onDelete: Cascade
cuenta_bancaria_id String?          @db.Uuid
estado             EstadoMovimiento @default(REGISTRADO)
```
```sql
CREATE TRIGGER compra_sin_borrado BEFORE DELETE ON compra
  FOR EACH ROW EXECUTE FUNCTION impedir_cambios();
CREATE TRIGGER pago_proveedor_sin_borrado BEFORE DELETE ON pago_proveedor
  FOR EACH ROW EXECUTE FUNCTION impedir_cambios();
ALTER TABLE compra ADD CONSTRAINT compra_saldo_valido
  CHECK (saldo >= 0 AND saldo <= total);
ALTER TABLE pago_proveedor ADD CONSTRAINT pago_proveedor_origen CHECK (
  (origen = 'CAJA' AND movimiento_caja_id IS NOT NULL AND cuenta_bancaria_id IS NULL)
  OR (origen = 'BANCO' AND cuenta_bancaria_id IS NOT NULL AND movimiento_caja_id IS NULL)
);
```
Anular la compra inserta `ANULACION_COMPRA`; no borra filas.

### 16. `DEVOLUCION` no está atada a la venta
**Modelo/campo:** `MovimientoCaja.tipo`; no hay `pago_id` ni `cuenta_id`.
**Problema:** La devolución de una venta es un movimiento de caja, no un `Pago` `REVERTIDO` ni una nota de crédito. El comentario dice que los cobros no van en esta tabla, pero el enum incluye `DEVOLUCION`.
**Consecuencia:** El efectivo baja y la venta sigue cobrada. Si además se revierte el pago, el arqueo resta dos veces. Si ya se facturó, no nace la nota de crédito.
**Corrección:** quitar `DEVOLUCION` de `TipoMovimientoCaja`. Reversar con `Pago.estado = REVERTIDO` (el esperado deja de sumar ese monto) y, si hay factura, con `Comprobante` `NOTA_CREDITO`. No insertar una salida de caja paralela por el mismo dinero.

### 17. El mismo pago se concilia dos veces
**Modelo/campo:** `ConciliacionLinea.pago_id`. Solo está indexado el par de líneas, no el pago.
**Problema:** No hay único de `pago_id` del lado `SISTEMA`. El mismo cobro QR puede parearse en dos conciliaciones.
**Consecuencia:** El extracto cuadra de más y un depósito real queda como faltante, o se da por verificada una venta que el banco no pagó.
**Corrección:**
```sql
CREATE UNIQUE INDEX conciliacion_pago_una_vez
  ON conciliacion_linea (pago_id)
  WHERE pago_id IS NOT NULL AND lado = 'SISTEMA';
```

### 18. El ítem puede no ser un producto y el precio puede ser negativo
**Modelo/campo:** `ItemCuenta.tipo` / `producto_id` / `sesion_mesa_id` / `precio_unitario` / `descuento`; `Descuento.valor`.
**Problema:** `item_cantidad_positiva` no exige origen según el tipo ni precio ≥ 0. Un `PORCENTAJE` cabe en `Decimal(12,2)` sin tope de 100. `SesionMesa.monto_tiempo` y el ítem `TIEMPO` son dos totales del mismo cobro.
**Consecuencia:** Se vende una cerveza sin `producto_id` y el kardex no se mueve. Un precio negativo o un 1000 % esquivan la autorización del descuento. El tiempo se suma dos veces a la cuenta.
**Corrección:**
```sql
ALTER TABLE item_cuenta ADD CONSTRAINT item_precio_valido CHECK (
  precio_unitario >= 0 AND descuento >= 0 AND subtotal >= 0 AND costo_unitario >= 0
);
ALTER TABLE item_cuenta ADD CONSTRAINT item_tipo_origen CHECK (
  (tipo = 'PRODUCTO' AND producto_id IS NOT NULL)
  OR (tipo = 'TIEMPO' AND sesion_mesa_id IS NOT NULL)
  OR (tipo = 'SERVICIO')
);
ALTER TABLE descuento ADD CONSTRAINT descuento_valor_valido CHECK (
  monto >= 0 AND (
    (tipo = 'PORCENTAJE' AND valor > 0 AND valor <= 100)
    OR (tipo = 'MONTO' AND valor > 0)
  )
);
```
El total de la cuenta sale solo de `item_cuenta` activo. `monto_tiempo` se calcula al cerrar la sesión; no se vuelve a sumar si ya existe el ítem `TIEMPO`.

### 19. La hora de negocio es la hora del servidor
**Modelo/campo:** `Cuenta.abierta_en`, `Pago.fecha`, `ItemCuenta.agregado_en`, `MovimientoCaja.fecha`, `MovimientoInventario.fecha`, `Comprobante.emitido_en`: todos `@default(now())`. No hay `recibido_en`.
**Problema:** El UUID v7 guarda el instante del dispositivo, pero la jornada se decide con estas columnas. Si el API no reenvía la hora del dispositivo, el default pone la hora de sincronización. No hay bandeja de operaciones por aplicar.
**Consecuencia:** Una partida jugada a las 02:00 y sincronizada a las 10:00 cae en la jornada siguiente. El corte de las 06:00 y el reporte del día mienten. Dos dispositivos que vendieron el mismo stock no tienen un orden de aplicación distinto del orden de llegada.
**Corrección:**
```prisma
ocurrido_en  DateTime  @db.Timestamptz(6) // sin @default; lo escribe el dispositivo
recibido_en  DateTime  @default(now()) @db.Timestamptz(6)
```
Aplicar el kardex y el saldo ordenados por `ocurrido_en` bajo el bloqueo de fila del hallazgo 9. La jornada se calcula con `ocurrido_en` y `hora_corte_jornada`, no con `recibido_en`.

### 20. El fiado no tiene titular ni tope
**Modelo/campo:** `Cuenta.estado = CREDITO`; `Cliente.limite_credito`. No hay saldo por cobrar.
**Problema:** Una cuenta `CREDITO` puede tener `cliente_id` nulo. `limite_credito` no se consulta en ninguna constraint. No hay movimiento de cuenta por cobrar, solo el saldo desnormalizado de la venta.
**Consecuencia:** Se fía a un mostrador anónimo o por encima del límite. Al cobrar después no se sabe cuánto debe ese cliente, y el límite se puede saltar con dos cuentas abiertas a la vez.
**Corrección:**
```sql
ALTER TABLE cuenta ADD CONSTRAINT credito_con_cliente CHECK (
  estado <> 'CREDITO' OR cliente_id IS NOT NULL
);
CREATE OR REPLACE FUNCTION fiado_dentro_de_limite() RETURNS trigger AS $$
DECLARE v_limite numeric; v_deuda numeric;
BEGIN
  IF NEW.estado <> 'CREDITO' THEN RETURN NEW; END IF;
  SELECT limite_credito INTO v_limite FROM cliente WHERE id = NEW.cliente_id FOR UPDATE;
  SELECT COALESCE(SUM(saldo), 0) INTO v_deuda FROM cuenta
   WHERE cliente_id = NEW.cliente_id AND estado = 'CREDITO' AND id <> NEW.id;
  IF v_limite <= 0 OR v_deuda + NEW.saldo > v_limite THEN
    RAISE EXCEPTION 'Fiado sobre el límite';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```

### 21. La tarifa de madrugada no está definida
**Modelo/campo:** `TarifaFranja.hora_inicio` / `hora_fin` / `dias_semana`; `Promocion` igual. `PausaSesion` sin rango.
**Problema:** No hay semántica para `hora_fin <= hora_inicio` (22:00–06:00, que es el horario real del billar) ni exclusión de solape. `dias_semana` acepta `0`, `8` o `{}`. Dos pausas de la misma sesión pueden solaparse; no hay único de pausa abierta.
**Consecuencia:** El minuto de la madrugada se cobra al precio diurno, a dos precios, o a ninguno, según la fila que lea la consulta. Dos pausas restan dos veces el mismo intervalo y la mesa se cobra de menos.
**Corrección:** normalizar el día y partir la franja que cruza medianoche en dos filas (22:00–24:00 y 00:00–06:00), con `CHECK (hora_fin > hora_inicio)` y `CHECK (dia BETWEEN 1 AND 7)`.
```sql
CREATE UNIQUE INDEX pausa_una_abierta
  ON pausa_sesion (sesion_id) WHERE termina_en IS NULL;
ALTER TABLE pausa_sesion ADD CONSTRAINT pausa_rango
  CHECK (termina_en IS NULL OR termina_en > inicia_en);
```

## Medio

### 22. El borrado lógico pelea con el único, y el código de barras no es único
**Modelo/campo:** `Mesa.@@unique([sucursal_id, codigo])`; igual `Producto.codigo`, `Zona.nombre`, `CategoriaProducto.nombre`, `Sucursal.codigo`. `Producto.codigo_barras` solo está indexado.
**Problema:** El único incluye filas con `eliminado_en`. El escáner no tiene único parcial.
**Consecuencia:** No se puede volver a crear la mesa «1» ni el producto con el mismo código después de archivarlo. Dos productos activos comparten código de barras y se vende el que devuelva el índice primero.
**Corrección:** reemplazar cada `@@unique` de catálogo con borrado lógico por un índice parcial.
```sql
CREATE UNIQUE INDEX mesa_codigo_activo
  ON mesa (sucursal_id, codigo) WHERE eliminado_en IS NULL;
CREATE UNIQUE INDEX producto_codigo_activo
  ON producto (sucursal_id, codigo) WHERE eliminado_en IS NULL;
CREATE UNIQUE INDEX producto_barras_activo
  ON producto (sucursal_id, codigo_barras)
  WHERE codigo_barras IS NOT NULL AND eliminado_en IS NULL;
```
La misma forma en `zona`, `categoria_producto` y `sucursal`.

### 23. Dos suscripciones vigentes
**Modelo/campo:** `Suscripcion.organizacion_id` / `estado`. Índice `(organizacion_id, estado)` sin único parcial.
**Problema:** Pueden coexistir varias filas `PRUEBA` o `ACTIVA`. Los topes `max_sucursales`, `max_mesas` y `max_usuarios` no tienen una fila canónica.
**Consecuencia:** El sistema no sabe qué plan cobrar ni qué tope aplicar. Se habilitan sucursales de más o se bloquea un local que sí pagó.
**Corrección:**
```sql
CREATE UNIQUE INDEX suscripcion_una_vigente
  ON suscripcion (organizacion_id)
  WHERE estado IN ('PRUEBA', 'ACTIVA');
```
