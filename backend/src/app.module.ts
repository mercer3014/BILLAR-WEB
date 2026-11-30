import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { validarEntorno } from './config/entorno.config.js';
import { SaludController } from './controllers/salud.controller.js';
import { LimiteSolicitudesGuard } from './guards/limite-solicitudes.guard.js';
import { AlertasModule } from './modules/alertas.module.js';
import { ArchivosModule } from './modules/archivos.module.js';
import { AuthModule } from './modules/auth.module.js';
import { BarraModule } from './modules/barra.module.js';
import { BitacoraModule } from './modules/bitacora.module.js';
import { BitacoraConsultaModule } from './modules/bitacora-consulta.module.js';
import { CajaModule } from './modules/caja.module.js';
import { ClientesModule } from './modules/clientes.module.js';
import { ComprasModule } from './modules/compras.module.js';
import { CuentasModule } from './modules/cuentas.module.js';
import { DatabaseModule } from './modules/database.module.js';
import { DispositivosModule } from './modules/dispositivos.module.js';
import { InventarioModule } from './modules/inventario.module.js';
import { MermasModule } from './modules/mermas.module.js';
import { MesasModule } from './modules/mesas.module.js';
import { MetodosPagoModule } from './modules/metodos-pago.module.js';
import { ProductosModule } from './modules/productos.module.js';
import { ExportarModule } from './modules/exportar.module.js';
import { ReportesModule } from './modules/reportes.module.js';
import { ProveedoresModule } from './modules/proveedores.module.js';
import { RealtimeModule } from './modules/realtime.module.js';
import { ReservasModule } from './modules/reservas.module.js';
import { SalonModule } from './modules/salon.module.js';
import { SucursalesModule } from './modules/sucursales.module.js';
import { TarifasModule } from './modules/tarifas.module.js';
import { TicketModule } from './modules/ticket.module.js';
import { UsuariosModule } from './modules/usuarios.module.js';
import { VentasModule } from './modules/ventas.module.js';
import { ZonasModule } from './modules/zonas.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validarEntorno }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60_000,
        limit: 300,
      },
    ]),
    DatabaseModule,
    RealtimeModule,
    BitacoraModule,
    BitacoraConsultaModule,
    AuthModule,
    MesasModule,
    SalonModule,
    DispositivosModule,
    UsuariosModule,
    CuentasModule,
    BarraModule,
    CajaModule,
    ArchivosModule,
    ProductosModule,
    InventarioModule,
    MermasModule,
    ComprasModule,
    ProveedoresModule,
    MetodosPagoModule,
    ClientesModule,
    ReportesModule,
    ExportarModule,
    SucursalesModule,
    ZonasModule,
    TarifasModule,
    TicketModule,
    ReservasModule,
    VentasModule,
    AlertasModule,
  ],
  controllers: [SaludController],
  providers: [
    { provide: APP_GUARD, useClass: LimiteSolicitudesGuard },
  ],
})
export class AppModule {}
