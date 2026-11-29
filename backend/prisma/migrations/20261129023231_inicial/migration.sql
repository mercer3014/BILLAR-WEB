-- CreateEnum
CREATE TYPE "estado_registro" AS ENUM ('ACTIVO', 'INACTIVO');

-- CreateEnum
CREATE TYPE "estado_suscripcion" AS ENUM ('PRUEBA', 'ACTIVA', 'VENCIDA', 'SUSPENDIDA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "tipo_dispositivo" AS ENUM ('CAJA', 'TABLET', 'TELEFONO', 'PANTALLA', 'OTRO');

-- CreateEnum
CREATE TYPE "tipo_documento_identidad" AS ENUM ('CI', 'NIT', 'PASAPORTE', 'CEX', 'OTRO');

-- CreateEnum
CREATE TYPE "tipo_valor_permiso" AS ENUM ('BOOLEANO', 'PORCENTAJE', 'MONTO', 'ALCANCE');

-- CreateEnum
CREATE TYPE "metodo_ingreso" AS ENUM ('CONTRASENA', 'PIN');

-- CreateEnum
CREATE TYPE "modalidad_tarifa" AS ENUM ('POR_HORA', 'PAQUETE', 'SIN_TIEMPO');

-- CreateEnum
CREATE TYPE "estado_fisico_mesa" AS ENUM ('ACTIVA', 'MANTENIMIENTO', 'INACTIVA');

-- CreateEnum
CREATE TYPE "tipo_cliente" AS ENUM ('PERSONA', 'GRUPO', 'EMPRESA');

-- CreateEnum
CREATE TYPE "estado_reserva" AS ENUM ('PENDIENTE', 'CONFIRMADA', 'CUMPLIDA', 'CANCELADA', 'NO_ASISTIO');

-- CreateEnum
CREATE TYPE "estado_jornada" AS ENUM ('ABIERTA', 'CERRADA', 'REABIERTA');

-- CreateEnum
CREATE TYPE "tipo_caja" AS ENUM ('MOSTRADOR', 'BARRA', 'TESORERIA');

-- CreateEnum
CREATE TYPE "origen_fondo" AS ENUM ('HEREDADO', 'CAJA_FUERTE', 'DUENO', 'OTRO');

-- CreateEnum
CREATE TYPE "estado_turno" AS ENUM ('ABIERTO', 'EN_ARQUEO', 'CERRADO', 'CERRADO_CON_DIFERENCIA', 'ANULADO');

-- CreateEnum
CREATE TYPE "tipo_conteo" AS ENUM ('APERTURA', 'CIERRE', 'RELEVO_ENTREGA', 'RELEVO_ACEPTA', 'SANGRIA');

-- CreateEnum
CREATE TYPE "tipo_arqueo" AS ENUM ('CIERRE_TURNO', 'RELEVO', 'CORTE_X');

-- CreateEnum
CREATE TYPE "estado_arqueo" AS ENUM ('BORRADOR', 'CONFIRMADO', 'PENDIENTE_APROBACION', 'APROBADO', 'OBSERVADO');

-- CreateEnum
CREATE TYPE "direccion_movimiento" AS ENUM ('ENTRADA', 'SALIDA');

-- CreateEnum
CREATE TYPE "estado_movimiento" AS ENUM ('REGISTRADO', 'ANULADO');

-- CreateEnum
CREATE TYPE "uso_cuenta_bancaria" AS ENUM ('QR', 'TARJETA', 'DEPOSITOS', 'MIXTO');

-- CreateEnum
CREATE TYPE "origen_conciliacion" AS ENUM ('QR', 'TARJETA', 'TRANSFERENCIA');

-- CreateEnum
CREATE TYPE "estado_conciliacion" AS ENUM ('ABIERTA', 'PARCIAL', 'CERRADA');

-- CreateEnum
CREATE TYPE "lado_conciliacion" AS ENUM ('SISTEMA', 'BANCO');

-- CreateEnum
CREATE TYPE "estado_coincidencia" AS ENUM ('SIN_PAR', 'PAREADO', 'DIFERENCIA_MONTO');

-- CreateEnum
CREATE TYPE "tipo_denominacion" AS ENUM ('BILLETE', 'MONEDA');

-- CreateEnum
CREATE TYPE "tipo_movimiento_caja" AS ENUM ('INGRESO_DUENO', 'INGRESO_PROPINA', 'INGRESO_OTRO', 'GASTO_MENOR', 'PAGO_PROVEEDOR', 'ADELANTO', 'SANGRIA_SALIDA', 'SANGRIA_ENTRADA', 'DEPOSITO_BANCO', 'AJUSTE_REDONDEO');

-- CreateEnum
CREATE TYPE "origen_fondos" AS ENUM ('CAJA', 'BANCO');

-- CreateEnum
CREATE TYPE "origen_cuenta" AS ENUM ('MESA', 'MOSTRADOR');

-- CreateEnum
CREATE TYPE "estado_cuenta" AS ENUM ('ABIERTA', 'COBRADA', 'CREDITO', 'ANULADA');

-- CreateEnum
CREATE TYPE "modalidad_tiempo" AS ENUM ('LIBRE', 'FIJO', 'PREPAGO');

-- CreateEnum
CREATE TYPE "estado_sesion_mesa" AS ENUM ('EN_JUEGO', 'PAUSADA', 'FINALIZADA', 'ANULADA');

-- CreateEnum
CREATE TYPE "tipo_item_cuenta" AS ENUM ('PRODUCTO', 'TIEMPO', 'SERVICIO');

-- CreateEnum
CREATE TYPE "estado_item" AS ENUM ('ACTIVO', 'ANULADO');

-- CreateEnum
CREATE TYPE "tipo_descuento" AS ENUM ('PORCENTAJE', 'MONTO');

-- CreateEnum
CREATE TYPE "estado_pago" AS ENUM ('PENDIENTE', 'CONFIRMADO', 'RECHAZADO', 'REVERTIDO');

-- CreateEnum
CREATE TYPE "tipo_comprobante" AS ENUM ('TICKET', 'FACTURA', 'NOTA_CREDITO');

-- CreateEnum
CREATE TYPE "estado_comprobante" AS ENUM ('EMITIDO', 'ANULADO', 'NO_EMITIDA', 'PENDIENTE', 'ACEPTADA', 'RECHAZADA', 'CONTINGENCIA');

-- CreateEnum
CREATE TYPE "tipo_producto" AS ENUM ('SIMPLE', 'COMBO', 'PREPARADO', 'SERVICIO');

-- CreateEnum
CREATE TYPE "tipo_movimiento_inventario" AS ENUM ('COMPRA', 'VENTA', 'ANULACION_VENTA', 'ANULACION_COMPRA', 'AJUSTE_ENTRADA', 'AJUSTE_SALIDA', 'MERMA', 'CONTEO', 'CONSUMO_INTERNO');

-- CreateEnum
CREATE TYPE "estado_conteo_inventario" AS ENUM ('BORRADOR', 'CONFIRMADO', 'ANULADO');

-- CreateEnum
CREATE TYPE "condicion_compra" AS ENUM ('CONTADO', 'CREDITO');

-- CreateEnum
CREATE TYPE "estado_compra" AS ENUM ('REGISTRADA', 'ANULADA');

-- CreateEnum
CREATE TYPE "ancho_papel" AS ENUM ('MM58', 'MM80');

-- CreateEnum
CREATE TYPE "tipo_integracion" AS ENUM ('FACTURACION_SIAT', 'QR_BANCARIO', 'CORREO', 'INTELIGENCIA_ARTIFICIAL', 'MENSAJERIA');

-- CreateEnum
CREATE TYPE "tipo_correlativo" AS ENUM ('CUENTA', 'TICKET', 'FACTURA', 'NOTA_CREDITO', 'NOTA_DEBITO', 'TURNO', 'COMPRA');

-- CreateTable
CREATE TABLE "plan" (
    "id" UUID NOT NULL,
    "codigo" VARCHAR(40) NOT NULL,
    "nombre" VARCHAR(80) NOT NULL,
    "max_sucursales" INTEGER NOT NULL,
    "max_mesas" INTEGER NOT NULL,
    "max_usuarios" INTEGER NOT NULL,
    "precio_mensual" DECIMAL(12,2) NOT NULL,
    "estado" "estado_registro" NOT NULL DEFAULT 'ACTIVO',
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organizacion" (
    "id" UUID NOT NULL,
    "nombre_comercial" VARCHAR(120) NOT NULL,
    "razon_social" VARCHAR(160),
    "nit" VARCHAR(20),
    "correo" VARCHAR(160),
    "telefono" VARCHAR(30),
    "moneda" CHAR(3) NOT NULL DEFAULT 'BOB',
    "zona_horaria" VARCHAR(60) NOT NULL DEFAULT 'America/La_Paz',
    "logo_id" UUID,
    "estado" "estado_registro" NOT NULL DEFAULT 'ACTIVO',
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "organizacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suscripcion" (
    "id" UUID NOT NULL,
    "organizacion_id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "inicia_en" TIMESTAMPTZ(6) NOT NULL,
    "vence_en" TIMESTAMPTZ(6) NOT NULL,
    "estado" "estado_suscripcion" NOT NULL DEFAULT 'PRUEBA',
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "suscripcion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sucursal" (
    "id" UUID NOT NULL,
    "organizacion_id" UUID NOT NULL,
    "codigo" VARCHAR(20) NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "direccion" VARCHAR(200),
    "ciudad" VARCHAR(80),
    "telefono" VARCHAR(30),
    "zona_horaria" VARCHAR(60) NOT NULL DEFAULT 'America/La_Paz',
    "hora_corte_jornada" TIME(0) NOT NULL DEFAULT '06:00:00'::time,
    "tolerancia_arqueo" DECIMAL(12,2) NOT NULL DEFAULT 2,
    "codigo_sucursal_sin" VARCHAR(20),
    "municipio" VARCHAR(80),
    "imagen_id" UUID,
    "estado" "estado_registro" NOT NULL DEFAULT 'ACTIVO',
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(6) NOT NULL,
    "eliminado_en" TIMESTAMPTZ(6),

    CONSTRAINT "sucursal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dispositivo" (
    "id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "nombre" VARCHAR(80) NOT NULL,
    "tipo" "tipo_dispositivo" NOT NULL,
    "hash_token" VARCHAR(128) NOT NULL,
    "ultimo_uso_en" TIMESTAMPTZ(6),
    "estado" "estado_registro" NOT NULL DEFAULT 'ACTIVO',
    "registrado_por" UUID,
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dispositivo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "persona" (
    "id" UUID NOT NULL,
    "organizacion_id" UUID,
    "nombres" VARCHAR(80) NOT NULL,
    "apellidos" VARCHAR(80),
    "tipo_documento" "tipo_documento_identidad",
    "numero_documento" VARCHAR(20),
    "complemento" VARCHAR(5),
    "telefono" VARCHAR(30),
    "correo" VARCHAR(160),
    "fecha_nacimiento" DATE,
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "persona_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usuario" (
    "id" UUID NOT NULL,
    "organizacion_id" UUID,
    "persona_id" UUID NOT NULL,
    "correo" VARCHAR(160),
    "hash_contrasena" VARCHAR(255),
    "es_admin_plataforma" BOOLEAN NOT NULL DEFAULT false,
    "es_propietario" BOOLEAN NOT NULL DEFAULT false,
    "estado" "estado_registro" NOT NULL DEFAULT 'ACTIVO',
    "debe_cambiar_clave" BOOLEAN NOT NULL DEFAULT true,
    "intentos_fallidos" SMALLINT NOT NULL DEFAULT 0,
    "nivel_bloqueo" SMALLINT NOT NULL DEFAULT 0,
    "bloqueado_hasta" TIMESTAMPTZ(6),
    "bloqueo_permanente" BOOLEAN NOT NULL DEFAULT false,
    "ultimo_ingreso_en" TIMESTAMPTZ(6),
    "version_sesion" INTEGER NOT NULL DEFAULT 1,
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(6) NOT NULL,
    "eliminado_en" TIMESTAMPTZ(6),

    CONSTRAINT "usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rol" (
    "id" UUID NOT NULL,
    "organizacion_id" UUID NOT NULL,
    "nombre" VARCHAR(60) NOT NULL,
    "descripcion" VARCHAR(200),
    "es_sistema" BOOLEAN NOT NULL DEFAULT false,
    "estado" "estado_registro" NOT NULL DEFAULT 'ACTIVO',
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "rol_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permiso" (
    "id" UUID NOT NULL,
    "codigo" VARCHAR(80) NOT NULL,
    "modulo" VARCHAR(40) NOT NULL,
    "descripcion" VARCHAR(200) NOT NULL,
    "tipo_valor" "tipo_valor_permiso" NOT NULL DEFAULT 'BOOLEANO',
    "orden" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "permiso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rol_permiso" (
    "rol_id" UUID NOT NULL,
    "permiso_id" UUID NOT NULL,
    "valor" VARCHAR(40),

    CONSTRAINT "rol_permiso_pkey" PRIMARY KEY ("rol_id","permiso_id")
);

-- CreateTable
CREATE TABLE "usuario_sucursal" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "rol_id" UUID NOT NULL,
    "hash_pin" VARCHAR(255),
    "intentos_pin" SMALLINT NOT NULL DEFAULT 0,
    "nivel_bloqueo_pin" SMALLINT NOT NULL DEFAULT 0,
    "pin_bloqueado_hasta" TIMESTAMPTZ(6),
    "estado" "estado_registro" NOT NULL DEFAULT 'ACTIVO',
    "asignado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usuario_sucursal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sesion" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "sucursal_id" UUID,
    "dispositivo_id" UUID,
    "hash_token" VARCHAR(128) NOT NULL,
    "metodo" "metodo_ingreso" NOT NULL,
    "version_sesion" INTEGER NOT NULL,
    "ip" VARCHAR(45),
    "agente_usuario" VARCHAR(300),
    "creada_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ultima_actividad_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expira_en" TIMESTAMPTZ(6) NOT NULL,
    "revocada_en" TIMESTAMPTZ(6),

    CONSTRAINT "sesion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "intento_ingreso" (
    "id" UUID NOT NULL,
    "usuario_id" UUID,
    "sucursal_id" UUID,
    "identificador" VARCHAR(160) NOT NULL,
    "metodo" "metodo_ingreso" NOT NULL,
    "exitoso" BOOLEAN NOT NULL,
    "motivo" VARCHAR(80),
    "ip" VARCHAR(45),
    "agente_usuario" VARCHAR(300),
    "fecha" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "intento_ingreso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recuperacion_clave" (
    "id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "hash_codigo" VARCHAR(128) NOT NULL,
    "intentos" SMALLINT NOT NULL DEFAULT 0,
    "expira_en" TIMESTAMPTZ(6) NOT NULL,
    "usado_en" TIMESTAMPTZ(6),
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recuperacion_clave_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bitacora" (
    "id" UUID NOT NULL,
    "organizacion_id" UUID NOT NULL,
    "sucursal_id" UUID,
    "usuario_id" UUID,
    "sesion_id" UUID,
    "dispositivo_id" UUID,
    "modulo" VARCHAR(40) NOT NULL,
    "accion" VARCHAR(60) NOT NULL,
    "entidad" VARCHAR(60),
    "entidad_id" UUID,
    "descripcion" VARCHAR(500),
    "datos_antes" JSONB,
    "datos_despues" JSONB,
    "ip" VARCHAR(45),
    "agente_usuario" VARCHAR(300),
    "fecha" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bitacora_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "archivo" (
    "id" UUID NOT NULL,
    "organizacion_id" UUID NOT NULL,
    "ruta" VARCHAR(300) NOT NULL,
    "nombre_original" VARCHAR(200),
    "tipo_mime" VARCHAR(80) NOT NULL,
    "tamano_bytes" INTEGER NOT NULL,
    "ancho" INTEGER,
    "alto" INTEGER,
    "hash_sha256" CHAR(64) NOT NULL,
    "subido_por_id" UUID,
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "archivo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "zona" (
    "id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "nombre" VARCHAR(60) NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "estado" "estado_registro" NOT NULL DEFAULT 'ACTIVO',
    "eliminado_en" TIMESTAMPTZ(6),

    CONSTRAINT "zona_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tipo_mesa" (
    "id" UUID NOT NULL,
    "organizacion_id" UUID NOT NULL,
    "codigo" VARCHAR(30) NOT NULL,
    "nombre" VARCHAR(60) NOT NULL,
    "cobra_tiempo" BOOLEAN NOT NULL DEFAULT true,
    "icono" VARCHAR(40),
    "estado" "estado_registro" NOT NULL DEFAULT 'ACTIVO',

    CONSTRAINT "tipo_mesa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tarifa" (
    "id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "nombre" VARCHAR(60) NOT NULL,
    "modalidad" "modalidad_tarifa" NOT NULL DEFAULT 'POR_HORA',
    "minutos_bloque" SMALLINT NOT NULL DEFAULT 15,
    "minutos_tolerancia" SMALLINT NOT NULL DEFAULT 5,
    "minutos_minimo" SMALLINT NOT NULL DEFAULT 30,
    "redondeo" DECIMAL(6,2) NOT NULL DEFAULT 0.50,
    "precio_paquete" DECIMAL(12,2),
    "minutos_paquete" INTEGER,
    "estado" "estado_registro" NOT NULL DEFAULT 'ACTIVO',
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "tarifa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tarifa_franja" (
    "id" UUID NOT NULL,
    "tarifa_id" UUID NOT NULL,
    "nombre" VARCHAR(40) NOT NULL,
    "dias_semana" INTEGER[],
    "hora_inicio" TIME(0) NOT NULL,
    "hora_fin" TIME(0) NOT NULL,
    "precio_hora" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "tarifa_franja_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mesa" (
    "id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "zona_id" UUID,
    "tipo_mesa_id" UUID NOT NULL,
    "tarifa_id" UUID,
    "codigo" VARCHAR(10) NOT NULL,
    "nombre" VARCHAR(60) NOT NULL,
    "descripcion" VARCHAR(120),
    "capacidad" SMALLINT,
    "color_insignia" VARCHAR(9) NOT NULL DEFAULT '#0B0B0B',
    "imagen_id" UUID,
    "recorte_imagen" JSONB,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "plano_x" SMALLINT,
    "plano_y" SMALLINT,
    "plano_rotacion" SMALLINT,
    "estado_fisico" "estado_fisico_mesa" NOT NULL DEFAULT 'ACTIVA',
    "version" INTEGER NOT NULL DEFAULT 1,
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(6) NOT NULL,
    "eliminado_en" TIMESTAMPTZ(6),

    CONSTRAINT "mesa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cliente" (
    "id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "tipo" "tipo_cliente" NOT NULL DEFAULT 'PERSONA',
    "nombre" VARCHAR(120) NOT NULL,
    "telefono" VARCHAR(30),
    "correo" VARCHAR(160),
    "tipo_documento" "tipo_documento_identidad",
    "numero_documento" VARCHAR(20),
    "complemento" VARCHAR(5),
    "razon_social" VARCHAR(160),
    "fecha_nacimiento" DATE,
    "limite_credito" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "datos_validados_sin" BOOLEAN NOT NULL DEFAULT false,
    "notas" VARCHAR(500),
    "estado" "estado_registro" NOT NULL DEFAULT 'ACTIVO',
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(6) NOT NULL,
    "eliminado_en" TIMESTAMPTZ(6),

    CONSTRAINT "cliente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reserva" (
    "id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "mesa_id" UUID NOT NULL,
    "cliente_id" UUID,
    "nombre_contacto" VARCHAR(120) NOT NULL,
    "telefono_contacto" VARCHAR(30),
    "inicia_en" TIMESTAMPTZ(6) NOT NULL,
    "termina_en" TIMESTAMPTZ(6) NOT NULL,
    "personas" SMALLINT,
    "monto_sena" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "pago_sena_id" UUID,
    "estado" "estado_reserva" NOT NULL DEFAULT 'PENDIENTE',
    "notas" VARCHAR(300),
    "registrada_por_id" UUID NOT NULL,
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "reserva_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "caja" (
    "id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "codigo" VARCHAR(10) NOT NULL,
    "nombre" VARCHAR(60) NOT NULL,
    "tipo" "tipo_caja" NOT NULL DEFAULT 'MOSTRADOR',
    "fondo_estandar" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "codigo_punto_venta_sin" VARCHAR(20),
    "estado" "estado_registro" NOT NULL DEFAULT 'ACTIVO',

    CONSTRAINT "caja_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cuenta_bancaria" (
    "id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "banco" VARCHAR(60) NOT NULL,
    "numero_enmascarado" VARCHAR(30) NOT NULL,
    "titular" VARCHAR(120),
    "moneda" CHAR(3) NOT NULL DEFAULT 'BOB',
    "uso" "uso_cuenta_bancaria" NOT NULL DEFAULT 'QR',
    "estado" "estado_registro" NOT NULL DEFAULT 'ACTIVO',

    CONSTRAINT "cuenta_bancaria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jornada" (
    "id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "fecha_operativa" DATE NOT NULL,
    "abierta_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cerrada_en" TIMESTAMPTZ(6),
    "estado" "estado_jornada" NOT NULL DEFAULT 'ABIERTA',
    "version_cierre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "jornada_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "turno_caja" (
    "id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "caja_id" UUID NOT NULL,
    "jornada_id" UUID NOT NULL,
    "numero" INTEGER NOT NULL,
    "cajero_id" UUID NOT NULL,
    "abierto_por_id" UUID NOT NULL,
    "autorizado_por_id" UUID,
    "abierto_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fondo_inicial" DECIMAL(12,2) NOT NULL,
    "fondo_origen" "origen_fondo" NOT NULL DEFAULT 'HEREDADO',
    "turno_anterior_id" UUID,
    "cerrado_por_id" UUID,
    "cerrado_en" TIMESTAMPTZ(6),
    "fondo_siguiente" DECIMAL(12,2),
    "estado" "estado_turno" NOT NULL DEFAULT 'ABIERTO',
    "observacion" VARCHAR(500),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "turno_caja_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "denominacion" (
    "id" UUID NOT NULL,
    "moneda" CHAR(3) NOT NULL DEFAULT 'BOB',
    "valor" DECIMAL(10,2) NOT NULL,
    "tipo" "tipo_denominacion" NOT NULL,
    "etiqueta" VARCHAR(20) NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "estado" "estado_registro" NOT NULL DEFAULT 'ACTIVO',

    CONSTRAINT "denominacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conteo_caja" (
    "id" UUID NOT NULL,
    "turno_id" UUID NOT NULL,
    "arqueo_id" UUID,
    "movimiento_id" UUID,
    "tipo" "tipo_conteo" NOT NULL,
    "total" DECIMAL(12,2) NOT NULL,
    "contado_por_id" UUID NOT NULL,
    "fecha" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conteo_caja_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conteo_caja_detalle" (
    "conteo_id" UUID NOT NULL,
    "denominacion_id" UUID NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "subtotal" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "conteo_caja_detalle_pkey" PRIMARY KEY ("conteo_id","denominacion_id")
);

-- CreateTable
CREATE TABLE "arqueo" (
    "id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "turno_id" UUID NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "tipo" "tipo_arqueo" NOT NULL DEFAULT 'CIERRE_TURNO',
    "ciego" BOOLEAN NOT NULL DEFAULT true,
    "efectivo_esperado" DECIMAL(12,2) NOT NULL,
    "efectivo_contado" DECIMAL(12,2) NOT NULL,
    "diferencia" DECIMAL(12,2) NOT NULL,
    "otros_metodos" JSONB,
    "dentro_tolerancia" BOOLEAN NOT NULL,
    "estado" "estado_arqueo" NOT NULL DEFAULT 'BORRADOR',
    "contado_por_id" UUID NOT NULL,
    "aprobado_por_id" UUID,
    "aprobado_en" TIMESTAMPTZ(6),
    "decision" VARCHAR(40),
    "comentario" VARCHAR(500),
    "hash_reporte" CHAR(64),
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "arqueo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "metodo_pago" (
    "id" UUID NOT NULL,
    "organizacion_id" UUID NOT NULL,
    "codigo" VARCHAR(20) NOT NULL,
    "nombre" VARCHAR(40) NOT NULL,
    "afecta_efectivo" BOOLEAN NOT NULL DEFAULT false,
    "requiere_conciliacion" BOOLEAN NOT NULL DEFAULT false,
    "requiere_referencia" BOOLEAN NOT NULL DEFAULT false,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "estado" "estado_registro" NOT NULL DEFAULT 'ACTIVO',

    CONSTRAINT "metodo_pago_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "motivo_movimiento" (
    "id" UUID NOT NULL,
    "organizacion_id" UUID NOT NULL,
    "tipo" "tipo_movimiento_caja" NOT NULL,
    "nombre" VARCHAR(60) NOT NULL,
    "monto_requiere_autorizacion" DECIMAL(12,2),
    "estado" "estado_registro" NOT NULL DEFAULT 'ACTIVO',

    CONSTRAINT "motivo_movimiento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movimiento_caja" (
    "id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "turno_id" UUID NOT NULL,
    "caja_id" UUID NOT NULL,
    "tipo" "tipo_movimiento_caja" NOT NULL,
    "direccion" "direccion_movimiento" NOT NULL,
    "motivo_id" UUID,
    "monto" DECIMAL(12,2) NOT NULL,
    "origen" "origen_fondos" NOT NULL DEFAULT 'CAJA',
    "concepto" VARCHAR(200) NOT NULL,
    "tercero" VARCHAR(120),
    "comprobante_id" UUID,
    "caja_destino_id" UUID,
    "movimiento_par_id" UUID,
    "estado" "estado_movimiento" NOT NULL DEFAULT 'REGISTRADO',
    "registrado_por_id" UUID NOT NULL,
    "autorizado_por_id" UUID,
    "fecha" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "anulado_en" TIMESTAMPTZ(6),
    "anulado_por_id" UUID,
    "motivo_anulacion" VARCHAR(300),

    CONSTRAINT "movimiento_caja_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conciliacion" (
    "id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "cuenta_bancaria_id" UUID NOT NULL,
    "jornada_id" UUID,
    "origen" "origen_conciliacion" NOT NULL,
    "estado" "estado_conciliacion" NOT NULL DEFAULT 'ABIERTA',
    "desde" TIMESTAMPTZ(6) NOT NULL,
    "hasta" TIMESTAMPTZ(6) NOT NULL,
    "creada_por_id" UUID NOT NULL,
    "creada_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conciliacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conciliacion_linea" (
    "id" UUID NOT NULL,
    "conciliacion_id" UUID NOT NULL,
    "pago_id" UUID,
    "lado" "lado_conciliacion" NOT NULL,
    "monto" DECIMAL(12,2) NOT NULL,
    "ocurrido_en" TIMESTAMPTZ(6) NOT NULL,
    "referencia" VARCHAR(80),
    "glosa" VARCHAR(200),
    "estado" "estado_coincidencia" NOT NULL DEFAULT 'SIN_PAR',
    "linea_par_id" UUID,

    CONSTRAINT "conciliacion_linea_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cuenta" (
    "id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "turno_id" UUID,
    "jornada_id" UUID NOT NULL,
    "numero" INTEGER NOT NULL,
    "origen" "origen_cuenta" NOT NULL,
    "cliente_id" UUID,
    "reserva_id" UUID,
    "cuenta_origen_id" UUID,
    "abierta_por_id" UUID NOT NULL,
    "abierta_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cerrada_en" TIMESTAMPTZ(6),
    "estado" "estado_cuenta" NOT NULL DEFAULT 'ABIERTA',
    "subtotal" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "descuento_total" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "total_pagado" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "saldo" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "documento_cliente" VARCHAR(20),
    "complemento_cliente" VARCHAR(5),
    "razon_social_cliente" VARCHAR(160),
    "observacion" VARCHAR(300),
    "anulada_por_id" UUID,
    "motivo_anulacion" VARCHAR(300),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "cuenta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sesion_mesa" (
    "id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "cuenta_id" UUID NOT NULL,
    "mesa_id" UUID NOT NULL,
    "tarifa_id" UUID,
    "modalidad" "modalidad_tiempo" NOT NULL DEFAULT 'LIBRE',
    "minutos_contratados" INTEGER,
    "aviso_minutos_antes" SMALLINT,
    "jugadores" SMALLINT,
    "inicia_en" TIMESTAMPTZ(6) NOT NULL,
    "termina_en" TIMESTAMPTZ(6),
    "tarifa_aplicada" JSONB NOT NULL,
    "minutos_jugados" INTEGER,
    "minutos_cobrados" INTEGER,
    "monto_tiempo" DECIMAL(12,2),
    "estado" "estado_sesion_mesa" NOT NULL DEFAULT 'EN_JUEGO',
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "sesion_mesa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pausa_sesion" (
    "id" UUID NOT NULL,
    "sesion_id" UUID NOT NULL,
    "inicia_en" TIMESTAMPTZ(6) NOT NULL,
    "termina_en" TIMESTAMPTZ(6),
    "usuario_id" UUID NOT NULL,
    "motivo" VARCHAR(200),

    CONSTRAINT "pausa_sesion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "traspaso_mesa" (
    "id" UUID NOT NULL,
    "sesion_id" UUID NOT NULL,
    "mesa_origen_id" UUID NOT NULL,
    "mesa_destino_id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "motivo" VARCHAR(200),
    "fecha" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "traspaso_mesa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item_cuenta" (
    "id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "cuenta_id" UUID NOT NULL,
    "tipo" "tipo_item_cuenta" NOT NULL,
    "producto_id" UUID,
    "sesion_mesa_id" UUID,
    "promocion_id" UUID,
    "descripcion" VARCHAR(160) NOT NULL,
    "cantidad" DECIMAL(12,3) NOT NULL,
    "precio_unitario" DECIMAL(12,2) NOT NULL,
    "costo_unitario" DECIMAL(12,4) NOT NULL DEFAULT 0,
    "descuento" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "subtotal" DECIMAL(12,2) NOT NULL,
    "estado" "estado_item" NOT NULL DEFAULT 'ACTIVO',
    "agregado_por_id" UUID NOT NULL,
    "agregado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "anulado_por_id" UUID,
    "anulado_en" TIMESTAMPTZ(6),
    "motivo_anulacion" VARCHAR(300),

    CONSTRAINT "item_cuenta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "descuento" (
    "id" UUID NOT NULL,
    "cuenta_id" UUID NOT NULL,
    "item_id" UUID,
    "tipo" "tipo_descuento" NOT NULL,
    "valor" DECIMAL(12,2) NOT NULL,
    "monto" DECIMAL(12,2) NOT NULL,
    "motivo" VARCHAR(200) NOT NULL,
    "solicitado_por_id" UUID NOT NULL,
    "autorizado_por_id" UUID,
    "fecha" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "descuento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pago" (
    "id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "cuenta_id" UUID NOT NULL,
    "jornada_id" UUID NOT NULL,
    "turno_id" UUID NOT NULL,
    "metodo_pago_id" UUID NOT NULL,
    "monto" DECIMAL(12,2) NOT NULL,
    "monto_recibido" DECIMAL(12,2),
    "cambio" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "ajuste_redondeo" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "estado" "estado_pago" NOT NULL DEFAULT 'PENDIENTE',
    "es_cobro_de_fiado" BOOLEAN NOT NULL DEFAULT false,
    "clave_idempotencia" VARCHAR(80),
    "cuenta_bancaria_id" UUID,
    "nombre_pagador" VARCHAR(120),
    "glosa" VARCHAR(200),
    "referencia" VARCHAR(80),
    "marca_tarjeta" VARCHAR(20),
    "ultimos4" CHAR(4),
    "lote" VARCHAR(20),
    "autorizacion" VARCHAR(20),
    "comprobante_id" UUID,
    "registrado_por_id" UUID NOT NULL,
    "fecha" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmado_por_id" UUID,
    "confirmado_en" TIMESTAMPTZ(6),
    "anulado_por_id" UUID,
    "anulado_en" TIMESTAMPTZ(6),
    "motivo_anulacion" VARCHAR(300),

    CONSTRAINT "pago_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comprobante" (
    "id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "cuenta_id" UUID NOT NULL,
    "tipo" "tipo_comprobante" NOT NULL DEFAULT 'TICKET',
    "numero" INTEGER NOT NULL,
    "estado" "estado_comprobante" NOT NULL DEFAULT 'EMITIDO',
    "documento_cliente" VARCHAR(20),
    "razon_social" VARCHAR(160),
    "total" DECIMAL(12,2) NOT NULL,
    "contenido" JSONB NOT NULL,
    "veces_impreso" INTEGER NOT NULL DEFAULT 0,
    "comprobante_origen_id" UUID,
    "codigo_punto_venta_sin" VARCHAR(20),
    "cuf" VARCHAR(255),
    "cufd" VARCHAR(100),
    "codigo_recepcion" VARCHAR(100),
    "leyenda" VARCHAR(300),
    "evento_significativo" VARCHAR(60),
    "respuesta_siat" JSONB,
    "emitido_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "anulado_en" TIMESTAMPTZ(6),

    CONSTRAINT "comprobante_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "correlativo" (
    "sucursal_id" UUID NOT NULL,
    "tipo" "tipo_correlativo" NOT NULL,
    "ultimo_numero" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "correlativo_pkey" PRIMARY KEY ("sucursal_id","tipo")
);

-- CreateTable
CREATE TABLE "unidad_medida" (
    "id" UUID NOT NULL,
    "codigo" VARCHAR(10) NOT NULL,
    "nombre" VARCHAR(40) NOT NULL,
    "abreviatura" VARCHAR(10) NOT NULL,

    CONSTRAINT "unidad_medida_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categoria_producto" (
    "id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "nombre" VARCHAR(60) NOT NULL,
    "icono" VARCHAR(40),
    "orden" INTEGER NOT NULL DEFAULT 0,
    "estado" "estado_registro" NOT NULL DEFAULT 'ACTIVO',
    "eliminado_en" TIMESTAMPTZ(6),

    CONSTRAINT "categoria_producto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "producto" (
    "id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "categoria_id" UUID NOT NULL,
    "unidad_medida_id" UUID NOT NULL,
    "codigo" VARCHAR(30) NOT NULL,
    "codigo_barras" VARCHAR(40),
    "nombre" VARCHAR(120) NOT NULL,
    "descripcion" VARCHAR(300),
    "imagen_id" UUID,
    "tipo" "tipo_producto" NOT NULL DEFAULT 'SIMPLE',
    "precio_venta" DECIMAL(12,2) NOT NULL,
    "costo_promedio" DECIMAL(12,4) NOT NULL DEFAULT 0,
    "controla_stock" BOOLEAN NOT NULL DEFAULT true,
    "stock_actual" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "stock_minimo" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "maneja_vencimiento" BOOLEAN NOT NULL DEFAULT false,
    "estado" "estado_registro" NOT NULL DEFAULT 'ACTIVO',
    "version" INTEGER NOT NULL DEFAULT 1,
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(6) NOT NULL,
    "eliminado_en" TIMESTAMPTZ(6),

    CONSTRAINT "producto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "componente_producto" (
    "producto_id" UUID NOT NULL,
    "componente_id" UUID NOT NULL,
    "cantidad" DECIMAL(12,3) NOT NULL,

    CONSTRAINT "componente_producto_pkey" PRIMARY KEY ("producto_id","componente_id")
);

-- CreateTable
CREATE TABLE "presentacion" (
    "id" UUID NOT NULL,
    "producto_id" UUID NOT NULL,
    "nombre" VARCHAR(60) NOT NULL,
    "factor" DECIMAL(12,3) NOT NULL,
    "codigo_barras" VARCHAR(40),
    "estado" "estado_registro" NOT NULL DEFAULT 'ACTIVO',

    CONSTRAINT "presentacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lote" (
    "id" UUID NOT NULL,
    "producto_id" UUID NOT NULL,
    "compra_item_id" UUID,
    "codigo" VARCHAR(40),
    "vence_en" DATE,
    "cantidad_inicial" DECIMAL(12,3) NOT NULL,
    "cantidad_actual" DECIMAL(12,3) NOT NULL,
    "costo_unitario" DECIMAL(12,4) NOT NULL,
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movimiento_inventario" (
    "id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "producto_id" UUID NOT NULL,
    "lote_id" UUID,
    "tipo" "tipo_movimiento_inventario" NOT NULL,
    "cantidad" DECIMAL(12,3) NOT NULL,
    "costo_unitario" DECIMAL(12,4) NOT NULL,
    "saldo_resultante" DECIMAL(12,3) NOT NULL,
    "referencia_tipo" VARCHAR(30),
    "referencia_id" UUID,
    "motivo" VARCHAR(200),
    "usuario_id" UUID NOT NULL,
    "fecha" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "movimiento_inventario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conteo_inventario" (
    "id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "numero" INTEGER NOT NULL,
    "estado" "estado_conteo_inventario" NOT NULL DEFAULT 'BORRADOR',
    "observacion" VARCHAR(300),
    "usuario_id" UUID NOT NULL,
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmado_en" TIMESTAMPTZ(6),

    CONSTRAINT "conteo_inventario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conteo_inventario_detalle" (
    "conteo_id" UUID NOT NULL,
    "producto_id" UUID NOT NULL,
    "stock_sistema" DECIMAL(12,3) NOT NULL,
    "stock_contado" DECIMAL(12,3) NOT NULL,
    "diferencia" DECIMAL(12,3) NOT NULL,

    CONSTRAINT "conteo_inventario_detalle_pkey" PRIMARY KEY ("conteo_id","producto_id")
);

-- CreateTable
CREATE TABLE "promocion" (
    "id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "producto_id" UUID NOT NULL,
    "nombre" VARCHAR(80) NOT NULL,
    "precio" DECIMAL(12,2) NOT NULL,
    "dias_semana" INTEGER[],
    "hora_inicio" TIME(0),
    "hora_fin" TIME(0),
    "vigente_desde" DATE,
    "vigente_hasta" DATE,
    "estado" "estado_registro" NOT NULL DEFAULT 'ACTIVO',

    CONSTRAINT "promocion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "proveedor" (
    "id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "razon_social" VARCHAR(160) NOT NULL,
    "nit" VARCHAR(20),
    "contacto" VARCHAR(120),
    "telefono" VARCHAR(30),
    "correo" VARCHAR(160),
    "direccion" VARCHAR(200),
    "dias_credito" SMALLINT NOT NULL DEFAULT 0,
    "estado" "estado_registro" NOT NULL DEFAULT 'ACTIVO',
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(6) NOT NULL,
    "eliminado_en" TIMESTAMPTZ(6),

    CONSTRAINT "proveedor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "proveedor_producto" (
    "proveedor_id" UUID NOT NULL,
    "producto_id" UUID NOT NULL,
    "presentacion_id" UUID,
    "costo_referencial" DECIMAL(12,4) NOT NULL,

    CONSTRAINT "proveedor_producto_pkey" PRIMARY KEY ("proveedor_id","producto_id")
);

-- CreateTable
CREATE TABLE "compra" (
    "id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "proveedor_id" UUID NOT NULL,
    "numero" INTEGER NOT NULL,
    "numero_documento" VARCHAR(40),
    "fecha" DATE NOT NULL,
    "condicion" "condicion_compra" NOT NULL DEFAULT 'CONTADO',
    "vence_en" DATE,
    "subtotal" DECIMAL(12,2) NOT NULL,
    "descuento" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(12,2) NOT NULL,
    "saldo" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "factura_id" UUID,
    "estado" "estado_compra" NOT NULL DEFAULT 'REGISTRADA',
    "registrada_por_id" UUID NOT NULL,
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "anulado_en" TIMESTAMPTZ(6),
    "motivo_anulacion" VARCHAR(300),

    CONSTRAINT "compra_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compra_item" (
    "id" UUID NOT NULL,
    "compra_id" UUID NOT NULL,
    "producto_id" UUID NOT NULL,
    "presentacion_id" UUID,
    "cantidad" DECIMAL(12,3) NOT NULL,
    "factor" DECIMAL(12,3) NOT NULL DEFAULT 1,
    "cantidad_base" DECIMAL(12,3) NOT NULL,
    "costo_unitario" DECIMAL(12,4) NOT NULL,
    "subtotal" DECIMAL(12,2) NOT NULL,
    "vence_en" DATE,

    CONSTRAINT "compra_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pago_proveedor" (
    "id" UUID NOT NULL,
    "compra_id" UUID NOT NULL,
    "metodo_pago_id" UUID NOT NULL,
    "monto" DECIMAL(12,2) NOT NULL,
    "origen" "origen_fondos" NOT NULL,
    "movimiento_caja_id" UUID,
    "cuenta_bancaria_id" UUID,
    "estado" "estado_movimiento" NOT NULL DEFAULT 'REGISTRADO',
    "usuario_id" UUID NOT NULL,
    "fecha" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pago_proveedor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "configuracion_ticket" (
    "sucursal_id" UUID NOT NULL,
    "ancho_papel" "ancho_papel" NOT NULL DEFAULT 'MM80',
    "logo_id" UUID,
    "nombre_negocio" VARCHAR(120) NOT NULL,
    "encabezado" VARCHAR(300),
    "pie" VARCHAR(300),
    "mostrar_documento" BOOLEAN NOT NULL DEFAULT true,
    "abrir_gaveta" BOOLEAN NOT NULL DEFAULT true,
    "imprimir_al_cobrar" BOOLEAN NOT NULL DEFAULT true,
    "nombre_impresora" VARCHAR(120),
    "actualizado_en" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "configuracion_ticket_pkey" PRIMARY KEY ("sucursal_id")
);

-- CreateTable
CREATE TABLE "parametro_sucursal" (
    "sucursal_id" UUID NOT NULL,
    "clave" VARCHAR(80) NOT NULL,
    "valor" JSONB NOT NULL,
    "actualizado_en" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "parametro_sucursal_pkey" PRIMARY KEY ("sucursal_id","clave")
);

-- CreateTable
CREATE TABLE "integracion" (
    "id" UUID NOT NULL,
    "organizacion_id" UUID NOT NULL,
    "tipo" "tipo_integracion" NOT NULL,
    "proveedor" VARCHAR(60) NOT NULL,
    "configuracion_cifrada" TEXT,
    "estado" "estado_registro" NOT NULL DEFAULT 'INACTIVO',
    "creado_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "integracion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notificacion" (
    "id" UUID NOT NULL,
    "sucursal_id" UUID NOT NULL,
    "usuario_id" UUID,
    "tipo" VARCHAR(40) NOT NULL,
    "titulo" VARCHAR(120) NOT NULL,
    "mensaje" VARCHAR(500) NOT NULL,
    "datos" JSONB,
    "creada_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leida_en" TIMESTAMPTZ(6),

    CONSTRAINT "notificacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clave_idempotencia" (
    "sucursal_id" UUID NOT NULL,
    "clave" VARCHAR(80) NOT NULL,
    "dispositivo_id" UUID,
    "hash_solicitud" CHAR(64) NOT NULL,
    "ruta" VARCHAR(120) NOT NULL,
    "codigo_estado" SMALLINT NOT NULL,
    "respuesta" JSONB,
    "creada_en" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clave_idempotencia_pkey" PRIMARY KEY ("sucursal_id","clave")
);

-- CreateIndex
CREATE UNIQUE INDEX "plan_codigo_key" ON "plan"("codigo");

-- CreateIndex
CREATE INDEX "suscripcion_organizacion_id_estado_idx" ON "suscripcion"("organizacion_id", "estado");

-- CreateIndex
CREATE INDEX "sucursal_organizacion_id_codigo_idx" ON "sucursal"("organizacion_id", "codigo");

-- CreateIndex
CREATE UNIQUE INDEX "dispositivo_hash_token_key" ON "dispositivo"("hash_token");

-- CreateIndex
CREATE INDEX "dispositivo_sucursal_id_idx" ON "dispositivo"("sucursal_id");

-- CreateIndex
CREATE INDEX "persona_organizacion_id_numero_documento_idx" ON "persona"("organizacion_id", "numero_documento");

-- CreateIndex
CREATE UNIQUE INDEX "usuario_persona_id_key" ON "usuario"("persona_id");

-- CreateIndex
CREATE UNIQUE INDEX "rol_organizacion_id_nombre_key" ON "rol"("organizacion_id", "nombre");

-- CreateIndex
CREATE UNIQUE INDEX "permiso_codigo_key" ON "permiso"("codigo");

-- CreateIndex
CREATE INDEX "usuario_sucursal_sucursal_id_estado_idx" ON "usuario_sucursal"("sucursal_id", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "usuario_sucursal_usuario_id_sucursal_id_key" ON "usuario_sucursal"("usuario_id", "sucursal_id");

-- CreateIndex
CREATE UNIQUE INDEX "sesion_hash_token_key" ON "sesion"("hash_token");

-- CreateIndex
CREATE INDEX "sesion_usuario_id_revocada_en_idx" ON "sesion"("usuario_id", "revocada_en");

-- CreateIndex
CREATE INDEX "intento_ingreso_usuario_id_fecha_idx" ON "intento_ingreso"("usuario_id", "fecha");

-- CreateIndex
CREATE INDEX "intento_ingreso_ip_fecha_idx" ON "intento_ingreso"("ip", "fecha");

-- CreateIndex
CREATE INDEX "recuperacion_clave_usuario_id_expira_en_idx" ON "recuperacion_clave"("usuario_id", "expira_en");

-- CreateIndex
CREATE INDEX "bitacora_sucursal_id_fecha_idx" ON "bitacora"("sucursal_id", "fecha");

-- CreateIndex
CREATE INDEX "bitacora_usuario_id_fecha_idx" ON "bitacora"("usuario_id", "fecha");

-- CreateIndex
CREATE INDEX "bitacora_entidad_entidad_id_idx" ON "bitacora"("entidad", "entidad_id");

-- CreateIndex
CREATE INDEX "bitacora_organizacion_id_fecha_idx" ON "bitacora"("organizacion_id", "fecha");

-- CreateIndex
CREATE INDEX "archivo_organizacion_id_idx" ON "archivo"("organizacion_id");

-- CreateIndex
CREATE INDEX "zona_sucursal_id_nombre_idx" ON "zona"("sucursal_id", "nombre");

-- CreateIndex
CREATE UNIQUE INDEX "tipo_mesa_organizacion_id_codigo_key" ON "tipo_mesa"("organizacion_id", "codigo");

-- CreateIndex
CREATE UNIQUE INDEX "tarifa_sucursal_id_nombre_key" ON "tarifa"("sucursal_id", "nombre");

-- CreateIndex
CREATE INDEX "tarifa_franja_tarifa_id_idx" ON "tarifa_franja"("tarifa_id");

-- CreateIndex
CREATE INDEX "mesa_sucursal_id_codigo_idx" ON "mesa"("sucursal_id", "codigo");

-- CreateIndex
CREATE INDEX "mesa_sucursal_id_zona_id_orden_idx" ON "mesa"("sucursal_id", "zona_id", "orden");

-- CreateIndex
CREATE INDEX "mesa_sucursal_id_estado_fisico_idx" ON "mesa"("sucursal_id", "estado_fisico");

-- CreateIndex
CREATE INDEX "cliente_sucursal_id_nombre_idx" ON "cliente"("sucursal_id", "nombre");

-- CreateIndex
CREATE INDEX "cliente_sucursal_id_telefono_idx" ON "cliente"("sucursal_id", "telefono");

-- CreateIndex
CREATE INDEX "cliente_sucursal_id_numero_documento_idx" ON "cliente"("sucursal_id", "numero_documento");

-- CreateIndex
CREATE UNIQUE INDEX "reserva_pago_sena_id_key" ON "reserva"("pago_sena_id");

-- CreateIndex
CREATE INDEX "reserva_sucursal_id_inicia_en_idx" ON "reserva"("sucursal_id", "inicia_en");

-- CreateIndex
CREATE INDEX "reserva_mesa_id_inicia_en_idx" ON "reserva"("mesa_id", "inicia_en");

-- CreateIndex
CREATE UNIQUE INDEX "caja_sucursal_id_codigo_key" ON "caja"("sucursal_id", "codigo");

-- CreateIndex
CREATE UNIQUE INDEX "jornada_sucursal_id_fecha_operativa_key" ON "jornada"("sucursal_id", "fecha_operativa");

-- CreateIndex
CREATE UNIQUE INDEX "turno_caja_turno_anterior_id_key" ON "turno_caja"("turno_anterior_id");

-- CreateIndex
CREATE INDEX "turno_caja_caja_id_estado_idx" ON "turno_caja"("caja_id", "estado");

-- CreateIndex
CREATE INDEX "turno_caja_jornada_id_idx" ON "turno_caja"("jornada_id");

-- CreateIndex
CREATE UNIQUE INDEX "turno_caja_sucursal_id_numero_key" ON "turno_caja"("sucursal_id", "numero");

-- CreateIndex
CREATE UNIQUE INDEX "denominacion_moneda_valor_tipo_key" ON "denominacion"("moneda", "valor", "tipo");

-- CreateIndex
CREATE INDEX "conteo_caja_turno_id_tipo_idx" ON "conteo_caja"("turno_id", "tipo");

-- CreateIndex
CREATE UNIQUE INDEX "arqueo_turno_id_tipo_version_key" ON "arqueo"("turno_id", "tipo", "version");

-- CreateIndex
CREATE UNIQUE INDEX "metodo_pago_organizacion_id_codigo_key" ON "metodo_pago"("organizacion_id", "codigo");

-- CreateIndex
CREATE UNIQUE INDEX "motivo_movimiento_organizacion_id_tipo_nombre_key" ON "motivo_movimiento"("organizacion_id", "tipo", "nombre");

-- CreateIndex
CREATE UNIQUE INDEX "movimiento_caja_movimiento_par_id_key" ON "movimiento_caja"("movimiento_par_id");

-- CreateIndex
CREATE INDEX "movimiento_caja_turno_id_fecha_idx" ON "movimiento_caja"("turno_id", "fecha");

-- CreateIndex
CREATE INDEX "movimiento_caja_caja_id_fecha_idx" ON "movimiento_caja"("caja_id", "fecha");

-- CreateIndex
CREATE INDEX "conciliacion_sucursal_id_desde_idx" ON "conciliacion"("sucursal_id", "desde");

-- CreateIndex
CREATE UNIQUE INDEX "conciliacion_linea_linea_par_id_key" ON "conciliacion_linea"("linea_par_id");

-- CreateIndex
CREATE INDEX "conciliacion_linea_conciliacion_id_estado_idx" ON "conciliacion_linea"("conciliacion_id", "estado");

-- CreateIndex
CREATE INDEX "cuenta_sucursal_id_estado_idx" ON "cuenta"("sucursal_id", "estado");

-- CreateIndex
CREATE INDEX "cuenta_cliente_id_estado_idx" ON "cuenta"("cliente_id", "estado");

-- CreateIndex
CREATE INDEX "cuenta_jornada_id_estado_idx" ON "cuenta"("jornada_id", "estado");

-- CreateIndex
CREATE INDEX "cuenta_turno_id_estado_idx" ON "cuenta"("turno_id", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "cuenta_sucursal_id_numero_key" ON "cuenta"("sucursal_id", "numero");

-- CreateIndex
CREATE INDEX "sesion_mesa_mesa_id_estado_idx" ON "sesion_mesa"("mesa_id", "estado");

-- CreateIndex
CREATE INDEX "sesion_mesa_cuenta_id_idx" ON "sesion_mesa"("cuenta_id");

-- CreateIndex
CREATE INDEX "pausa_sesion_sesion_id_idx" ON "pausa_sesion"("sesion_id");

-- CreateIndex
CREATE INDEX "traspaso_mesa_sesion_id_idx" ON "traspaso_mesa"("sesion_id");

-- CreateIndex
CREATE INDEX "item_cuenta_cuenta_id_estado_idx" ON "item_cuenta"("cuenta_id", "estado");

-- CreateIndex
CREATE INDEX "item_cuenta_producto_id_idx" ON "item_cuenta"("producto_id");

-- CreateIndex
CREATE INDEX "descuento_cuenta_id_idx" ON "descuento"("cuenta_id");

-- CreateIndex
CREATE INDEX "pago_turno_id_metodo_pago_id_estado_idx" ON "pago"("turno_id", "metodo_pago_id", "estado");

-- CreateIndex
CREATE INDEX "pago_jornada_id_estado_idx" ON "pago"("jornada_id", "estado");

-- CreateIndex
CREATE INDEX "pago_cuenta_bancaria_id_estado_idx" ON "pago"("cuenta_bancaria_id", "estado");

-- CreateIndex
CREATE INDEX "pago_cuenta_id_idx" ON "pago"("cuenta_id");

-- CreateIndex
CREATE UNIQUE INDEX "pago_sucursal_id_clave_idempotencia_key" ON "pago"("sucursal_id", "clave_idempotencia");

-- CreateIndex
CREATE UNIQUE INDEX "comprobante_cuf_key" ON "comprobante"("cuf");

-- CreateIndex
CREATE INDEX "comprobante_cuenta_id_idx" ON "comprobante"("cuenta_id");

-- CreateIndex
CREATE INDEX "comprobante_sucursal_id_estado_emitido_en_idx" ON "comprobante"("sucursal_id", "estado", "emitido_en");

-- CreateIndex
CREATE UNIQUE INDEX "comprobante_sucursal_id_tipo_numero_key" ON "comprobante"("sucursal_id", "tipo", "numero");

-- CreateIndex
CREATE UNIQUE INDEX "unidad_medida_codigo_key" ON "unidad_medida"("codigo");

-- CreateIndex
CREATE INDEX "categoria_producto_sucursal_id_nombre_idx" ON "categoria_producto"("sucursal_id", "nombre");

-- CreateIndex
CREATE INDEX "producto_sucursal_id_codigo_idx" ON "producto"("sucursal_id", "codigo");

-- CreateIndex
CREATE INDEX "producto_sucursal_id_categoria_id_estado_idx" ON "producto"("sucursal_id", "categoria_id", "estado");

-- CreateIndex
CREATE INDEX "producto_sucursal_id_codigo_barras_idx" ON "producto"("sucursal_id", "codigo_barras");

-- CreateIndex
CREATE UNIQUE INDEX "presentacion_producto_id_nombre_key" ON "presentacion"("producto_id", "nombre");

-- CreateIndex
CREATE INDEX "lote_producto_id_vence_en_idx" ON "lote"("producto_id", "vence_en");

-- CreateIndex
CREATE INDEX "movimiento_inventario_producto_id_fecha_idx" ON "movimiento_inventario"("producto_id", "fecha");

-- CreateIndex
CREATE INDEX "movimiento_inventario_sucursal_id_fecha_idx" ON "movimiento_inventario"("sucursal_id", "fecha");

-- CreateIndex
CREATE INDEX "movimiento_inventario_referencia_tipo_referencia_id_idx" ON "movimiento_inventario"("referencia_tipo", "referencia_id");

-- CreateIndex
CREATE UNIQUE INDEX "conteo_inventario_sucursal_id_numero_key" ON "conteo_inventario"("sucursal_id", "numero");

-- CreateIndex
CREATE INDEX "promocion_sucursal_id_estado_idx" ON "promocion"("sucursal_id", "estado");

-- CreateIndex
CREATE INDEX "proveedor_sucursal_id_razon_social_idx" ON "proveedor"("sucursal_id", "razon_social");

-- CreateIndex
CREATE INDEX "compra_proveedor_id_estado_idx" ON "compra"("proveedor_id", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "compra_sucursal_id_numero_key" ON "compra"("sucursal_id", "numero");

-- CreateIndex
CREATE INDEX "compra_item_compra_id_idx" ON "compra_item"("compra_id");

-- CreateIndex
CREATE UNIQUE INDEX "pago_proveedor_movimiento_caja_id_key" ON "pago_proveedor"("movimiento_caja_id");

-- CreateIndex
CREATE INDEX "pago_proveedor_compra_id_idx" ON "pago_proveedor"("compra_id");

-- CreateIndex
CREATE UNIQUE INDEX "integracion_organizacion_id_tipo_proveedor_key" ON "integracion"("organizacion_id", "tipo", "proveedor");

-- CreateIndex
CREATE INDEX "notificacion_sucursal_id_creada_en_idx" ON "notificacion"("sucursal_id", "creada_en");

-- CreateIndex
CREATE INDEX "clave_idempotencia_creada_en_idx" ON "clave_idempotencia"("creada_en");

-- AddForeignKey
ALTER TABLE "organizacion" ADD CONSTRAINT "organizacion_logo_id_fkey" FOREIGN KEY ("logo_id") REFERENCES "archivo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "suscripcion" ADD CONSTRAINT "suscripcion_organizacion_id_fkey" FOREIGN KEY ("organizacion_id") REFERENCES "organizacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "suscripcion" ADD CONSTRAINT "suscripcion_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sucursal" ADD CONSTRAINT "sucursal_organizacion_id_fkey" FOREIGN KEY ("organizacion_id") REFERENCES "organizacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sucursal" ADD CONSTRAINT "sucursal_imagen_id_fkey" FOREIGN KEY ("imagen_id") REFERENCES "archivo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dispositivo" ADD CONSTRAINT "dispositivo_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "persona" ADD CONSTRAINT "persona_organizacion_id_fkey" FOREIGN KEY ("organizacion_id") REFERENCES "organizacion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuario" ADD CONSTRAINT "usuario_organizacion_id_fkey" FOREIGN KEY ("organizacion_id") REFERENCES "organizacion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuario" ADD CONSTRAINT "usuario_persona_id_fkey" FOREIGN KEY ("persona_id") REFERENCES "persona"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rol" ADD CONSTRAINT "rol_organizacion_id_fkey" FOREIGN KEY ("organizacion_id") REFERENCES "organizacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rol_permiso" ADD CONSTRAINT "rol_permiso_rol_id_fkey" FOREIGN KEY ("rol_id") REFERENCES "rol"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rol_permiso" ADD CONSTRAINT "rol_permiso_permiso_id_fkey" FOREIGN KEY ("permiso_id") REFERENCES "permiso"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuario_sucursal" ADD CONSTRAINT "usuario_sucursal_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuario_sucursal" ADD CONSTRAINT "usuario_sucursal_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuario_sucursal" ADD CONSTRAINT "usuario_sucursal_rol_id_fkey" FOREIGN KEY ("rol_id") REFERENCES "rol"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesion" ADD CONSTRAINT "sesion_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesion" ADD CONSTRAINT "sesion_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesion" ADD CONSTRAINT "sesion_dispositivo_id_fkey" FOREIGN KEY ("dispositivo_id") REFERENCES "dispositivo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "intento_ingreso" ADD CONSTRAINT "intento_ingreso_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "intento_ingreso" ADD CONSTRAINT "intento_ingreso_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recuperacion_clave" ADD CONSTRAINT "recuperacion_clave_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bitacora" ADD CONSTRAINT "bitacora_organizacion_id_fkey" FOREIGN KEY ("organizacion_id") REFERENCES "organizacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bitacora" ADD CONSTRAINT "bitacora_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bitacora" ADD CONSTRAINT "bitacora_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bitacora" ADD CONSTRAINT "bitacora_sesion_id_fkey" FOREIGN KEY ("sesion_id") REFERENCES "sesion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bitacora" ADD CONSTRAINT "bitacora_dispositivo_id_fkey" FOREIGN KEY ("dispositivo_id") REFERENCES "dispositivo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "archivo" ADD CONSTRAINT "archivo_organizacion_id_fkey" FOREIGN KEY ("organizacion_id") REFERENCES "organizacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "archivo" ADD CONSTRAINT "archivo_subido_por_id_fkey" FOREIGN KEY ("subido_por_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "zona" ADD CONSTRAINT "zona_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tipo_mesa" ADD CONSTRAINT "tipo_mesa_organizacion_id_fkey" FOREIGN KEY ("organizacion_id") REFERENCES "organizacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tarifa" ADD CONSTRAINT "tarifa_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tarifa_franja" ADD CONSTRAINT "tarifa_franja_tarifa_id_fkey" FOREIGN KEY ("tarifa_id") REFERENCES "tarifa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mesa" ADD CONSTRAINT "mesa_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mesa" ADD CONSTRAINT "mesa_zona_id_fkey" FOREIGN KEY ("zona_id") REFERENCES "zona"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mesa" ADD CONSTRAINT "mesa_tipo_mesa_id_fkey" FOREIGN KEY ("tipo_mesa_id") REFERENCES "tipo_mesa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mesa" ADD CONSTRAINT "mesa_tarifa_id_fkey" FOREIGN KEY ("tarifa_id") REFERENCES "tarifa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mesa" ADD CONSTRAINT "mesa_imagen_id_fkey" FOREIGN KEY ("imagen_id") REFERENCES "archivo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cliente" ADD CONSTRAINT "cliente_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reserva" ADD CONSTRAINT "reserva_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reserva" ADD CONSTRAINT "reserva_mesa_id_fkey" FOREIGN KEY ("mesa_id") REFERENCES "mesa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reserva" ADD CONSTRAINT "reserva_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "cliente"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reserva" ADD CONSTRAINT "reserva_registrada_por_id_fkey" FOREIGN KEY ("registrada_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reserva" ADD CONSTRAINT "reserva_pago_sena_id_fkey" FOREIGN KEY ("pago_sena_id") REFERENCES "pago"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "caja" ADD CONSTRAINT "caja_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuenta_bancaria" ADD CONSTRAINT "cuenta_bancaria_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jornada" ADD CONSTRAINT "jornada_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "turno_caja" ADD CONSTRAINT "turno_caja_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "turno_caja" ADD CONSTRAINT "turno_caja_caja_id_fkey" FOREIGN KEY ("caja_id") REFERENCES "caja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "turno_caja" ADD CONSTRAINT "turno_caja_jornada_id_fkey" FOREIGN KEY ("jornada_id") REFERENCES "jornada"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "turno_caja" ADD CONSTRAINT "turno_caja_cajero_id_fkey" FOREIGN KEY ("cajero_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "turno_caja" ADD CONSTRAINT "turno_caja_abierto_por_id_fkey" FOREIGN KEY ("abierto_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "turno_caja" ADD CONSTRAINT "turno_caja_autorizado_por_id_fkey" FOREIGN KEY ("autorizado_por_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "turno_caja" ADD CONSTRAINT "turno_caja_cerrado_por_id_fkey" FOREIGN KEY ("cerrado_por_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "turno_caja" ADD CONSTRAINT "turno_caja_turno_anterior_id_fkey" FOREIGN KEY ("turno_anterior_id") REFERENCES "turno_caja"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conteo_caja" ADD CONSTRAINT "conteo_caja_turno_id_fkey" FOREIGN KEY ("turno_id") REFERENCES "turno_caja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conteo_caja" ADD CONSTRAINT "conteo_caja_arqueo_id_fkey" FOREIGN KEY ("arqueo_id") REFERENCES "arqueo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conteo_caja" ADD CONSTRAINT "conteo_caja_movimiento_id_fkey" FOREIGN KEY ("movimiento_id") REFERENCES "movimiento_caja"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conteo_caja" ADD CONSTRAINT "conteo_caja_contado_por_id_fkey" FOREIGN KEY ("contado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conteo_caja_detalle" ADD CONSTRAINT "conteo_caja_detalle_conteo_id_fkey" FOREIGN KEY ("conteo_id") REFERENCES "conteo_caja"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conteo_caja_detalle" ADD CONSTRAINT "conteo_caja_detalle_denominacion_id_fkey" FOREIGN KEY ("denominacion_id") REFERENCES "denominacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "arqueo" ADD CONSTRAINT "arqueo_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "arqueo" ADD CONSTRAINT "arqueo_turno_id_fkey" FOREIGN KEY ("turno_id") REFERENCES "turno_caja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "arqueo" ADD CONSTRAINT "arqueo_contado_por_id_fkey" FOREIGN KEY ("contado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "arqueo" ADD CONSTRAINT "arqueo_aprobado_por_id_fkey" FOREIGN KEY ("aprobado_por_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "metodo_pago" ADD CONSTRAINT "metodo_pago_organizacion_id_fkey" FOREIGN KEY ("organizacion_id") REFERENCES "organizacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "motivo_movimiento" ADD CONSTRAINT "motivo_movimiento_organizacion_id_fkey" FOREIGN KEY ("organizacion_id") REFERENCES "organizacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimiento_caja" ADD CONSTRAINT "movimiento_caja_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimiento_caja" ADD CONSTRAINT "movimiento_caja_caja_id_fkey" FOREIGN KEY ("caja_id") REFERENCES "caja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimiento_caja" ADD CONSTRAINT "movimiento_caja_turno_id_fkey" FOREIGN KEY ("turno_id") REFERENCES "turno_caja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimiento_caja" ADD CONSTRAINT "movimiento_caja_motivo_id_fkey" FOREIGN KEY ("motivo_id") REFERENCES "motivo_movimiento"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimiento_caja" ADD CONSTRAINT "movimiento_caja_comprobante_id_fkey" FOREIGN KEY ("comprobante_id") REFERENCES "archivo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimiento_caja" ADD CONSTRAINT "movimiento_caja_caja_destino_id_fkey" FOREIGN KEY ("caja_destino_id") REFERENCES "caja"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimiento_caja" ADD CONSTRAINT "movimiento_caja_movimiento_par_id_fkey" FOREIGN KEY ("movimiento_par_id") REFERENCES "movimiento_caja"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimiento_caja" ADD CONSTRAINT "movimiento_caja_registrado_por_id_fkey" FOREIGN KEY ("registrado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimiento_caja" ADD CONSTRAINT "movimiento_caja_autorizado_por_id_fkey" FOREIGN KEY ("autorizado_por_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimiento_caja" ADD CONSTRAINT "movimiento_caja_anulado_por_id_fkey" FOREIGN KEY ("anulado_por_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conciliacion" ADD CONSTRAINT "conciliacion_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conciliacion" ADD CONSTRAINT "conciliacion_cuenta_bancaria_id_fkey" FOREIGN KEY ("cuenta_bancaria_id") REFERENCES "cuenta_bancaria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conciliacion" ADD CONSTRAINT "conciliacion_jornada_id_fkey" FOREIGN KEY ("jornada_id") REFERENCES "jornada"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conciliacion" ADD CONSTRAINT "conciliacion_creada_por_id_fkey" FOREIGN KEY ("creada_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conciliacion_linea" ADD CONSTRAINT "conciliacion_linea_conciliacion_id_fkey" FOREIGN KEY ("conciliacion_id") REFERENCES "conciliacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conciliacion_linea" ADD CONSTRAINT "conciliacion_linea_pago_id_fkey" FOREIGN KEY ("pago_id") REFERENCES "pago"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conciliacion_linea" ADD CONSTRAINT "conciliacion_linea_linea_par_id_fkey" FOREIGN KEY ("linea_par_id") REFERENCES "conciliacion_linea"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuenta" ADD CONSTRAINT "cuenta_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuenta" ADD CONSTRAINT "cuenta_turno_id_fkey" FOREIGN KEY ("turno_id") REFERENCES "turno_caja"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuenta" ADD CONSTRAINT "cuenta_jornada_id_fkey" FOREIGN KEY ("jornada_id") REFERENCES "jornada"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuenta" ADD CONSTRAINT "cuenta_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "cliente"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuenta" ADD CONSTRAINT "cuenta_reserva_id_fkey" FOREIGN KEY ("reserva_id") REFERENCES "reserva"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuenta" ADD CONSTRAINT "cuenta_cuenta_origen_id_fkey" FOREIGN KEY ("cuenta_origen_id") REFERENCES "cuenta"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuenta" ADD CONSTRAINT "cuenta_abierta_por_id_fkey" FOREIGN KEY ("abierta_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuenta" ADD CONSTRAINT "cuenta_anulada_por_id_fkey" FOREIGN KEY ("anulada_por_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesion_mesa" ADD CONSTRAINT "sesion_mesa_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesion_mesa" ADD CONSTRAINT "sesion_mesa_cuenta_id_fkey" FOREIGN KEY ("cuenta_id") REFERENCES "cuenta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesion_mesa" ADD CONSTRAINT "sesion_mesa_mesa_id_fkey" FOREIGN KEY ("mesa_id") REFERENCES "mesa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesion_mesa" ADD CONSTRAINT "sesion_mesa_tarifa_id_fkey" FOREIGN KEY ("tarifa_id") REFERENCES "tarifa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pausa_sesion" ADD CONSTRAINT "pausa_sesion_sesion_id_fkey" FOREIGN KEY ("sesion_id") REFERENCES "sesion_mesa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pausa_sesion" ADD CONSTRAINT "pausa_sesion_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "traspaso_mesa" ADD CONSTRAINT "traspaso_mesa_sesion_id_fkey" FOREIGN KEY ("sesion_id") REFERENCES "sesion_mesa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "traspaso_mesa" ADD CONSTRAINT "traspaso_mesa_mesa_origen_id_fkey" FOREIGN KEY ("mesa_origen_id") REFERENCES "mesa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "traspaso_mesa" ADD CONSTRAINT "traspaso_mesa_mesa_destino_id_fkey" FOREIGN KEY ("mesa_destino_id") REFERENCES "mesa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "traspaso_mesa" ADD CONSTRAINT "traspaso_mesa_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_cuenta" ADD CONSTRAINT "item_cuenta_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_cuenta" ADD CONSTRAINT "item_cuenta_cuenta_id_fkey" FOREIGN KEY ("cuenta_id") REFERENCES "cuenta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_cuenta" ADD CONSTRAINT "item_cuenta_producto_id_fkey" FOREIGN KEY ("producto_id") REFERENCES "producto"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_cuenta" ADD CONSTRAINT "item_cuenta_sesion_mesa_id_fkey" FOREIGN KEY ("sesion_mesa_id") REFERENCES "sesion_mesa"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_cuenta" ADD CONSTRAINT "item_cuenta_promocion_id_fkey" FOREIGN KEY ("promocion_id") REFERENCES "promocion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_cuenta" ADD CONSTRAINT "item_cuenta_agregado_por_id_fkey" FOREIGN KEY ("agregado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_cuenta" ADD CONSTRAINT "item_cuenta_anulado_por_id_fkey" FOREIGN KEY ("anulado_por_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "descuento" ADD CONSTRAINT "descuento_cuenta_id_fkey" FOREIGN KEY ("cuenta_id") REFERENCES "cuenta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "descuento" ADD CONSTRAINT "descuento_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "item_cuenta"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "descuento" ADD CONSTRAINT "descuento_solicitado_por_id_fkey" FOREIGN KEY ("solicitado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "descuento" ADD CONSTRAINT "descuento_autorizado_por_id_fkey" FOREIGN KEY ("autorizado_por_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pago" ADD CONSTRAINT "pago_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pago" ADD CONSTRAINT "pago_jornada_id_fkey" FOREIGN KEY ("jornada_id") REFERENCES "jornada"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pago" ADD CONSTRAINT "pago_cuenta_id_fkey" FOREIGN KEY ("cuenta_id") REFERENCES "cuenta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pago" ADD CONSTRAINT "pago_turno_id_fkey" FOREIGN KEY ("turno_id") REFERENCES "turno_caja"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pago" ADD CONSTRAINT "pago_metodo_pago_id_fkey" FOREIGN KEY ("metodo_pago_id") REFERENCES "metodo_pago"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pago" ADD CONSTRAINT "pago_cuenta_bancaria_id_fkey" FOREIGN KEY ("cuenta_bancaria_id") REFERENCES "cuenta_bancaria"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pago" ADD CONSTRAINT "pago_comprobante_id_fkey" FOREIGN KEY ("comprobante_id") REFERENCES "archivo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pago" ADD CONSTRAINT "pago_registrado_por_id_fkey" FOREIGN KEY ("registrado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pago" ADD CONSTRAINT "pago_confirmado_por_id_fkey" FOREIGN KEY ("confirmado_por_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pago" ADD CONSTRAINT "pago_anulado_por_id_fkey" FOREIGN KEY ("anulado_por_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comprobante" ADD CONSTRAINT "comprobante_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comprobante" ADD CONSTRAINT "comprobante_cuenta_id_fkey" FOREIGN KEY ("cuenta_id") REFERENCES "cuenta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comprobante" ADD CONSTRAINT "comprobante_comprobante_origen_id_fkey" FOREIGN KEY ("comprobante_origen_id") REFERENCES "comprobante"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "correlativo" ADD CONSTRAINT "correlativo_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categoria_producto" ADD CONSTRAINT "categoria_producto_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "producto" ADD CONSTRAINT "producto_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "producto" ADD CONSTRAINT "producto_categoria_id_fkey" FOREIGN KEY ("categoria_id") REFERENCES "categoria_producto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "producto" ADD CONSTRAINT "producto_unidad_medida_id_fkey" FOREIGN KEY ("unidad_medida_id") REFERENCES "unidad_medida"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "producto" ADD CONSTRAINT "producto_imagen_id_fkey" FOREIGN KEY ("imagen_id") REFERENCES "archivo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "componente_producto" ADD CONSTRAINT "componente_producto_producto_id_fkey" FOREIGN KEY ("producto_id") REFERENCES "producto"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "componente_producto" ADD CONSTRAINT "componente_producto_componente_id_fkey" FOREIGN KEY ("componente_id") REFERENCES "producto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "presentacion" ADD CONSTRAINT "presentacion_producto_id_fkey" FOREIGN KEY ("producto_id") REFERENCES "producto"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lote" ADD CONSTRAINT "lote_producto_id_fkey" FOREIGN KEY ("producto_id") REFERENCES "producto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lote" ADD CONSTRAINT "lote_compra_item_id_fkey" FOREIGN KEY ("compra_item_id") REFERENCES "compra_item"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimiento_inventario" ADD CONSTRAINT "movimiento_inventario_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimiento_inventario" ADD CONSTRAINT "movimiento_inventario_producto_id_fkey" FOREIGN KEY ("producto_id") REFERENCES "producto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimiento_inventario" ADD CONSTRAINT "movimiento_inventario_lote_id_fkey" FOREIGN KEY ("lote_id") REFERENCES "lote"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimiento_inventario" ADD CONSTRAINT "movimiento_inventario_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conteo_inventario" ADD CONSTRAINT "conteo_inventario_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conteo_inventario" ADD CONSTRAINT "conteo_inventario_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conteo_inventario_detalle" ADD CONSTRAINT "conteo_inventario_detalle_conteo_id_fkey" FOREIGN KEY ("conteo_id") REFERENCES "conteo_inventario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conteo_inventario_detalle" ADD CONSTRAINT "conteo_inventario_detalle_producto_id_fkey" FOREIGN KEY ("producto_id") REFERENCES "producto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promocion" ADD CONSTRAINT "promocion_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promocion" ADD CONSTRAINT "promocion_producto_id_fkey" FOREIGN KEY ("producto_id") REFERENCES "producto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proveedor" ADD CONSTRAINT "proveedor_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proveedor_producto" ADD CONSTRAINT "proveedor_producto_proveedor_id_fkey" FOREIGN KEY ("proveedor_id") REFERENCES "proveedor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proveedor_producto" ADD CONSTRAINT "proveedor_producto_producto_id_fkey" FOREIGN KEY ("producto_id") REFERENCES "producto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proveedor_producto" ADD CONSTRAINT "proveedor_producto_presentacion_id_fkey" FOREIGN KEY ("presentacion_id") REFERENCES "presentacion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compra" ADD CONSTRAINT "compra_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compra" ADD CONSTRAINT "compra_proveedor_id_fkey" FOREIGN KEY ("proveedor_id") REFERENCES "proveedor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compra" ADD CONSTRAINT "compra_factura_id_fkey" FOREIGN KEY ("factura_id") REFERENCES "archivo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compra" ADD CONSTRAINT "compra_registrada_por_id_fkey" FOREIGN KEY ("registrada_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compra_item" ADD CONSTRAINT "compra_item_compra_id_fkey" FOREIGN KEY ("compra_id") REFERENCES "compra"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compra_item" ADD CONSTRAINT "compra_item_producto_id_fkey" FOREIGN KEY ("producto_id") REFERENCES "producto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compra_item" ADD CONSTRAINT "compra_item_presentacion_id_fkey" FOREIGN KEY ("presentacion_id") REFERENCES "presentacion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pago_proveedor" ADD CONSTRAINT "pago_proveedor_compra_id_fkey" FOREIGN KEY ("compra_id") REFERENCES "compra"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pago_proveedor" ADD CONSTRAINT "pago_proveedor_metodo_pago_id_fkey" FOREIGN KEY ("metodo_pago_id") REFERENCES "metodo_pago"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pago_proveedor" ADD CONSTRAINT "pago_proveedor_movimiento_caja_id_fkey" FOREIGN KEY ("movimiento_caja_id") REFERENCES "movimiento_caja"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pago_proveedor" ADD CONSTRAINT "pago_proveedor_cuenta_bancaria_id_fkey" FOREIGN KEY ("cuenta_bancaria_id") REFERENCES "cuenta_bancaria"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pago_proveedor" ADD CONSTRAINT "pago_proveedor_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "configuracion_ticket" ADD CONSTRAINT "configuracion_ticket_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "configuracion_ticket" ADD CONSTRAINT "configuracion_ticket_logo_id_fkey" FOREIGN KEY ("logo_id") REFERENCES "archivo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parametro_sucursal" ADD CONSTRAINT "parametro_sucursal_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "integracion" ADD CONSTRAINT "integracion_organizacion_id_fkey" FOREIGN KEY ("organizacion_id") REFERENCES "organizacion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificacion" ADD CONSTRAINT "notificacion_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificacion" ADD CONSTRAINT "notificacion_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clave_idempotencia" ADD CONSTRAINT "clave_idempotencia_sucursal_id_fkey" FOREIGN KEY ("sucursal_id") REFERENCES "sucursal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ============ Reglas adicionales (prisma/sql/reglas-base.sql) ============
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
