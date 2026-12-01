import type { ErrorApi } from '@taco/shared';

export const baseUrl =
  (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_API_URL) ||
  'http://localhost:3020/api/v1';

export class ErrorApiCliente extends Error {
  readonly codigo: string;
  readonly detalles: ErrorApi['detalles'];
  readonly status: number;

  constructor(status: number, cuerpo: ErrorApi) {
    super(cuerpo.mensaje);
    this.name = 'ErrorApiCliente';
    this.codigo = cuerpo.codigo;
    this.detalles = cuerpo.detalles;
    this.status = status;
  }
}

function esErrorApi(valor: unknown): valor is ErrorApi {
  return (
    typeof valor === 'object' &&
    valor !== null &&
    'codigo' in valor &&
    'mensaje' in valor &&
    typeof (valor as ErrorApi).codigo === 'string' &&
    typeof (valor as ErrorApi).mensaje === 'string'
  );
}

/** Origen del servidor (sin /api/v1) para Socket.IO. */
export function origenServidor(): string {
  return baseUrl.replace(/\/api\/v1\/?$/, '');
}

type OpcionesApi = Omit<RequestInit, 'body'> & { body?: unknown };

export async function api<T>(ruta: string, opciones: OpcionesApi = {}): Promise<T> {
  const { body, headers, ...resto } = opciones;
  const init: RequestInit = {
    credentials: 'include',
    ...resto,
    headers: {
      Accept: 'application/json',
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  };

  let respuesta: Response;
  try {
    respuesta = await fetch(`${baseUrl}${ruta}`, init);
  } catch (err) {
    // Corte de red o servidor apagado: el navegador solo dice «Failed to fetch».
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new ErrorApiCliente(0, {
      codigo: 'SIN_CONEXION',
      mensaje: 'No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.',
    });
  }

  if (respuesta.status === 204) {
    if (!respuesta.ok) {
      throw new ErrorApiCliente(respuesta.status, {
        codigo: `HTTP_${respuesta.status}`,
        mensaje: respuesta.statusText || 'Sin contenido',
      });
    }
    return undefined as T;
  }

  let datos: unknown = null;
  const texto = await respuesta.text();
  if (texto) {
    try {
      datos = JSON.parse(texto) as unknown;
    } catch {
      datos = null;
    }
  }

  if (!respuesta.ok) {
    if (respuesta.status === 401) irAIngreso(esErrorApi(datos) ? datos.codigo : null);
    if (esErrorApi(datos)) {
      throw new ErrorApiCliente(respuesta.status, datos);
    }
    throw new ErrorApiCliente(respuesta.status, {
      codigo: `HTTP_${respuesta.status}`,
      mensaje: respuesta.statusText || 'Error en la solicitud',
    });
  }

  return datos as T;
}

/** Un 401 es sesión vencida, salvo el de una contraseña actual mal escrita al cambiarla. */
function irAIngreso(codigo: string | null): void {
  if (codigo === 'CLAVE_ACTUAL_INCORRECTA' || typeof window === 'undefined') return;
  if (window.location.pathname.startsWith('/ingreso')) return;
  // Cliente HTTP global: fuera del árbol de React no hay useRouter.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- redirigir sesión expirada
  window.location.assign('/ingreso');
}