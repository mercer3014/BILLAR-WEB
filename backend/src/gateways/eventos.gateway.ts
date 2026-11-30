import { Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnGatewayConnection, OnGatewayDisconnect, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import cookieParser from 'cookie-parser';
import type { Server, Socket } from 'socket.io';
import { COOKIE_SESION, SesionesService, type SesionValidada } from '../services/sesiones.service.js';

/** Cada cuánto se vuelve a comprobar la sesión de los sockets abiertos. */
export const INTERVALO_REVALIDACION_MS = 60_000;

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
  // Sin cabecera Origin solo se acepta fuera de producción (pruebas y herramientas locales)
  const sinOrigenPermitido = !origen && process.env.NODE_ENV !== 'production';
  if (sinOrigenPermitido || (origen && origenesPermitidosSocket.includes(origen))) {
    cb(null, true);
    return;
  }
  cb(new Error('Origen no permitido'));
}

/**
 * Tiempo real autenticado: valida la cookie firmada `taco_sesion` del handshake
 * y une el socket únicamente a la sala de la sucursal de su sesión.
 * La sesión se vuelve a comprobar cada minuto y al cerrarse se cortan sus sockets.
 */
@WebSocketGateway({
  namespace: '/tiempo-real',
  // No publicar el cliente JavaScript (revela la versión de Socket.IO)
  serveClient: false,
  cors: {
    origin: validarOrigenSocket,
    credentials: true,
  },
})
export class EventosGateway implements OnGatewayConnection, OnGatewayDisconnect, OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('TiempoReal');
  private readonly conectados = new Map<string, Socket>();
  private temporizador: NodeJS.Timeout | null = null;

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

  onModuleInit(): void {
    this.sesiones.alRevocar((sesionId) => this.desconectarSesion(sesionId));
    this.temporizador = setInterval(() => void this.revalidarConexiones(), INTERVALO_REVALIDACION_MS);
    this.temporizador.unref();
  }

  onModuleDestroy(): void {
    if (this.temporizador) clearInterval(this.temporizador);
    this.temporizador = null;
  }

  async handleConnection(cliente: Socket): Promise<void> {
    try {
      const sesion = await this.validarSocket(cliente, new Date(), true);
      if (!sesion) {
        cliente.disconnect(true);
        return;
      }
      // Pudo cerrarse mientras se validaba
      if (cliente.disconnected) return;

      cliente.data = {
        ...cliente.data,
        sucursalId: sesion.sucursalId,
        usuarioId: sesion.usuarioId,
        sesionId: sesion.sesionId,
      };
      this.conectados.set(cliente.id, cliente);

      await cliente.join(salaSucursal(sesion.sucursalId));
      this.log.debug(`Conectado ${cliente.id} a ${sesion.sucursalId}`);
    } catch {
      cliente.disconnect(true);
    }
  }

  handleDisconnect(cliente: Socket): void {
    this.conectados.delete(cliente.id);
  }

  /** Corta los sockets abiertos con una sesión (al salir o cambiar de sucursal). */
  desconectarSesion(sesionId: string): void {
    for (const cliente of [...this.conectados.values()]) {
      if (cliente.data.sesionId === sesionId) this.cortar(cliente);
    }
  }

  /**
   * Corta los sockets cuya sesión ya no vale (vencida, revocada, dispositivo o usuario desactivado).
   * No cuenta como actividad: una pantalla abierta no mantiene viva la sesión.
   */
  async revalidarConexiones(ahora: Date = new Date()): Promise<void> {
    await Promise.all(
      [...this.conectados.values()].map(async (cliente) => {
        try {
          const sesion = await this.validarSocket(cliente, ahora, false);
          if (!sesion || sesion.sucursalId !== cliente.data.sucursalId) this.cortar(cliente);
        } catch (err) {
          // Un fallo pasajero de la base no demuestra que la sesión sea inválida: se reintenta luego
          this.log.warn(`No se pudo revalidar ${cliente.id}: ${err instanceof Error ? err.message : String(err)}`);
        }
      }),
    );
  }

  /** Emite un evento a todos los dispositivos conectados de una sucursal. */
  emitir(sucursalId: string, evento: string, datos: unknown): void {
    this.servidor?.to(salaSucursal(sucursalId)).emit(evento, datos);
  }

  private cortar(cliente: Socket): void {
    this.conectados.delete(cliente.id);
    cliente.disconnect(true);
  }

  /** Sesión del handshake, solo si puede recibir datos de una sucursal. */
  private async validarSocket(
    cliente: Socket,
    ahora: Date,
    renovar: boolean,
  ): Promise<(SesionValidada & { sucursalId: string }) | null> {
    const token = extraerTokenSesionFirmado(
      cliente.handshake?.headers?.cookie,
      this.config.getOrThrow<string>('SECRETO_COOKIES'),
    );
    if (!token) return null;

    const sesion = await this.sesiones.validar(token, ahora, { renovar });
    if (!sesion?.sucursalId || !sesion.organizacionActiva || sesion.debeCambiarClave) return null;
    return { ...sesion, sucursalId: sesion.sucursalId };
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
