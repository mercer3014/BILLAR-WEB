import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import cookieParser from 'cookie-parser';
import type { Server, Socket } from 'socket.io';
import { COOKIE_SESION, SesionesService } from '../services/sesiones.service.js';

/** Lista dinámica de orígenes permitidos para CORS del socket (sincronizada con ConfigService). */
let origenesPermitidosSocket: string[] = parsearOrigenes(process.env.ORIGENES_PERMITIDOS);

function parsearOrigenes(valor?: string): string[] {
  return (valor ?? 'http://localhost:5190')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

function validarOrigenSocket(
  origen: string | undefined,
  cb: (err: Error | null, permitir?: boolean) => void,
): void {
  if (!origen || origenesPermitidosSocket.includes(origen)) {
    cb(null, true);
    return;
  }
  cb(new Error('Origen no permitido'));
}

/**
 * Tiempo real autenticado: valida la cookie firmada `taco_sesion` del handshake
 * y une el socket únicamente a la sala de la sucursal de su sesión.
 */
@WebSocketGateway({
  namespace: '/tiempo-real',
  cors: {
    origin: validarOrigenSocket,
    credentials: true,
  },
})
export class EventosGateway implements OnGatewayConnection {
  private readonly log = new Logger('TiempoReal');

  @WebSocketServer()
  servidor!: Server;

  constructor(
    private readonly sesiones: SesionesService,
    private readonly config: ConfigService,
  ) {
    const origenesConfig = this.config.get<string>('ORIGENES_PERMITIDOS');
    if (origenesConfig) {
      origenesPermitidosSocket = parsearOrigenes(origenesConfig);
    }
  }

  async handleConnection(cliente: Socket): Promise<void> {
    try {
      const token = extraerTokenSesionFirmado(
        cliente.handshake?.headers?.cookie,
        this.config.getOrThrow<string>('SECRETO_COOKIES'),
      );
      if (!token) {
        cliente.disconnect(true);
        return;
      }

      const sesion = await this.sesiones.validar(token);
      if (!sesion || !sesion.sucursalId) {
        cliente.disconnect(true);
        return;
      }

      cliente.data = {
        ...cliente.data,
        sucursalId: sesion.sucursalId,
        usuarioId: sesion.usuarioId,
        sesionId: sesion.sesionId,
      };

      await cliente.join(salaSucursal(sesion.sucursalId));
      this.log.debug(`Conectado ${cliente.id} a ${sesion.sucursalId}`);
    } catch {
      cliente.disconnect(true);
    }
  }

  /** Emite un evento a todos los dispositivos conectados de una sucursal. */
  emitir(sucursalId: string, evento: string, datos: unknown): void {
    this.servidor?.to(salaSucursal(sucursalId)).emit(evento, datos);
  }
}

export const salaSucursal = (id: string) => `sucursal:${id}`;

/** Extrae y verifica la firma de `taco_sesion` desde la cabecera HTTP `Cookie` del handshake. */
export function extraerTokenSesionFirmado(cabeceraCookie: string | undefined, secreto: string): string | null {
  if (!cabeceraCookie) return null;

  for (const par of cabeceraCookie.split(';')) {
    const idx = par.indexOf('=');
    if (idx <= 0) continue;
    const nombre = par.slice(0, idx).trim();
    if (nombre !== COOKIE_SESION) continue;

    const valorBruto = par.slice(idx + 1).trim();
    let decodificado: string;
    try {
      decodificado = decodeURIComponent(valorBruto);
    } catch {
      return null;
    }

    // Exigir firma explícita (`s:`): `signedCookie` devuelve sin cambios cookies no firmadas
    if (!decodificado.startsWith('s:')) return null;

    const verificado = cookieParser.signedCookie(decodificado, secreto);
    return typeof verificado === 'string' && verificado.length > 0 ? verificado : null;
  }

  return null;
}
