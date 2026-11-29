import { Logger } from '@nestjs/common';
import { OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';

/**
 * Tiempo real: cada dispositivo se une a la sala de su sucursal y recibe los cambios
 * (mesa abierta, ítem agregado, cobro…). Así nadie tiene que refrescar la página.
 * La autenticación del socket la completa el módulo auth (lee la cookie de sesión).
 */
@WebSocketGateway({ namespace: '/tiempo-real', cors: { origin: true, credentials: true } })
export class EventosGateway implements OnGatewayConnection {
  private readonly log = new Logger('TiempoReal');

  @WebSocketServer()
  servidor!: Server;

  handleConnection(cliente: Socket): void {
    const sucursalId = cliente.data?.sucursalId as string | undefined;
    if (!sucursalId) {
      // Hasta que auth asigne la sucursal, el socket no recibe nada
      return;
    }
    void cliente.join(salaSucursal(sucursalId));
    this.log.debug(`Conectado ${cliente.id} a ${sucursalId}`);
  }

  /** Emite un evento a todos los dispositivos de una sucursal. */
  emitir(sucursalId: string, evento: string, datos: unknown): void {
    this.servidor.to(salaSucursal(sucursalId)).emit(evento, datos);
  }
}

export const salaSucursal = (id: string) => `sucursal:${id}`;
