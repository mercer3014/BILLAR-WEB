-- Opciones de impresión del ticket: mostrar u ocultar cliente, mesa, cajero, detalle de tiempo y logo.
-- La fecha y el número del ticket siempre se imprimen.
ALTER TABLE "configuracion_ticket" ADD COLUMN "mostrar_cliente" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "configuracion_ticket" ADD COLUMN "mostrar_mesa" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "configuracion_ticket" ADD COLUMN "mostrar_cajero" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "configuracion_ticket" ADD COLUMN "mostrar_tiempo" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "configuracion_ticket" ADD COLUMN "mostrar_logo" BOOLEAN NOT NULL DEFAULT true;
