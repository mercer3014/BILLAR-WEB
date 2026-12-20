import 'reflect-metadata';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { RequestMethod } from '@nestjs/common';
import { PERMISOS } from '@taco/shared';
import { beforeAll, describe, expect, it } from 'vitest';
import { CLAVE_PUBLICO } from '../../src/decorators/publico.decorator.js';
import { CLAVE_PERMISO_UNO_DE } from '../../src/decorators/requiere-uno.decorator.js';
import { CLAVE_PERMISO_REQUERIDO } from '../../src/decorators/requiere.decorator.js';

/**
 * Rutas de escritura que no exigen un permiso, cada una con su motivo.
 * Solo `auth/*`: actúan sobre la propia sesión de quien llama.
 */
const EXCEPCIONES: Record<string, string> = {
  'POST auth/salir': 'cualquiera puede cerrar su propia sesión',
  'POST auth/cambiar-clave': 'cada quien cambia la suya y tiene que dar la actual',
  'POST auth/cambiar-sucursal': 'el service comprueba el acceso a la sucursal destino',
};

const METODOS_ESCRITURA = new Set<RequestMethod>([
  RequestMethod.POST,
  RequestMethod.PUT,
  RequestMethod.PATCH,
  RequestMethod.DELETE,
  RequestMethod.ALL,
]);

interface Ruta {
  nombre: string;
  esEscritura: boolean;
  publica: boolean;
  permiso: string | undefined;
}

/** Recorre todos los archivos de `src/controllers`, estén o no registrados en un módulo. */
async function leerRutas(): Promise<Ruta[]> {
  const carpeta = join(__dirname, '../../src/controllers');
  const rutas: Ruta[] = [];

  for (const archivo of readdirSync(carpeta).filter((f) => f.endsWith('.ts'))) {
    const modulo = (await import(join(carpeta, archivo))) as Record<string, unknown>;
    for (const clase of Object.values(modulo)) {
      if (typeof clase !== 'function') continue;
      const base = Reflect.getMetadata('path', clase) as string | undefined;
      if (base === undefined) continue;

      for (const propiedad of Object.getOwnPropertyNames(clase.prototype)) {
        const handler = (clase.prototype as Record<string, unknown>)[propiedad];
        if (propiedad === 'constructor' || typeof handler !== 'function') continue;
        const metodo = Reflect.getMetadata('method', handler) as RequestMethod | undefined;
        if (metodo === undefined) continue;

        const sub = (Reflect.getMetadata('path', handler) as string) ?? '';
        const camino = [base, sub].filter((p) => p && p !== '/').join('/');
        const leer = <T>(clave: string) =>
          (Reflect.getMetadata(clave, handler) ?? Reflect.getMetadata(clave, clase)) as T | undefined;

        rutas.push({
          nombre: `${RequestMethod[metodo]} ${camino}`,
          esEscritura: METODOS_ESCRITURA.has(metodo),
          publica: leer<boolean>(CLAVE_PUBLICO) === true,
          permiso: leer<string>(CLAVE_PERMISO_REQUERIDO) ?? leer<string[]>(CLAVE_PERMISO_UNO_DE)?.[0],
        });
      }
    }
  }
  return rutas;
}

describe('Permisos declarados en todos los controladores', () => {
  let rutas: Ruta[];

  beforeAll(async () => {
    rutas = await leerRutas();
  }, 30_000);

  it('el recorrido encuentra las rutas de escritura conocidas', () => {
    expect(rutas.filter((r) => r.esEscritura).map((r) => r.nombre)).toEqual(
      expect.arrayContaining([
        'POST mesas',
        'PATCH mesas/:id',
        'PUT mesas/orden',
        'DELETE mesas/:id',
        'POST dispositivos',
        'DELETE dispositivos/:id',
        'POST usuarios/:id/desbloquear',
        'POST auth/salir',
      ]),
    );
  });

  it('toda ruta de escritura tiene @Requiere o @Publico (salvo las excepciones justificadas)', () => {
    const sinProteccion = rutas
      .filter((r) => r.esEscritura && !r.publica && !r.permiso && !(r.nombre in EXCEPCIONES))
      .map((r) => r.nombre);
    expect(sinProteccion).toEqual([]);
  });

  it('las excepciones existen y son solo de auth/*', () => {
    for (const nombre of Object.keys(EXCEPCIONES)) {
      expect(nombre).toMatch(/^[A-Z]+ auth\//);
      expect(rutas.map((r) => r.nombre)).toContain(nombre);
    }
  });

  it('los permisos exigidos existen en el catálogo y cada ruta nueva exige el suyo', () => {
    const catalogo = new Set<string>(PERMISOS.map((p) => p.codigo));
    for (const ruta of rutas.filter((r) => r.permiso)) {
      expect(catalogo.has(ruta.permiso as string), ruta.nombre).toBe(true);
    }
    const permisoDe = (nombre: string) => rutas.find((r) => r.nombre === nombre)?.permiso;
    for (const nombre of ['POST mesas', 'PATCH mesas/:id', 'PUT mesas/orden', 'DELETE mesas/:id']) {
      expect(permisoDe(nombre), nombre).toBe('mesas.editar');
    }
    expect(permisoDe('POST usuarios/:id/desbloquear')).toBe('usuarios.gestionar');
    const flujoMesa: Record<string, string> = {
      'POST mesas/:id/abrir': 'mesas.abrir',
      'POST sesiones-mesa/:id/pausar': 'mesas.abrir',
      'POST sesiones-mesa/:id/reanudar': 'mesas.abrir',
      'POST cuentas': 'cuentas.agregar_item',
      'POST cuentas/:id/items': 'cuentas.agregar_item',
      'POST cuentas/:id/items/:itemId/anular': 'cuentas.anular_item',
      'POST cuentas/:id/cobrar': 'cuentas.cobrar',
      'POST cuentas/:id/descuentos': 'cuentas.descuento',
      'POST cuentas/:id/anular': 'cuentas.anular',
      'GET cuentas/por-cobrar': 'cuentas.cobrar',
      'POST cuentas/:id/ticket': 'cuentas.cobrar',
      'POST cuentas/:id/ticket/reimprimir': 'comprobantes.reimprimir',
      'GET comprobantes': 'comprobantes.reimprimir',
      'POST sesiones-mesa/:id/traspasar': 'mesas.abrir',
      'POST sesiones-mesa/:id/extender-tiempo': 'mesas.abrir',
      'GET pagos/pendientes': 'caja.confirmar_qr',
      'POST pagos/:id/confirmar': 'caja.confirmar_qr',
      'POST pagos/:id/rechazar': 'caja.confirmar_qr',
      'GET clientes': 'cuentas.fiar',
      'GET clientes/:id': 'cuentas.fiar',
      'POST clientes': 'clientes.editar',
      'PATCH clientes/:id': 'clientes.editar',
      'DELETE clientes/:id': 'clientes.editar',
      'POST clientes/:id/cobrar-fiado': 'cuentas.cobrar',
      'GET reservas': 'reservas.gestionar',
      'POST reservas': 'reservas.gestionar',
      'PATCH reservas/:id': 'reservas.gestionar',
      'POST reservas/:id/cancelar': 'reservas.gestionar',
      'POST reservas/:id/no-show': 'reservas.gestionar',
      'POST ventas': 'cuentas.agregar_item',
      'GET ventas': 'cuentas.cobrar',
      'GET barra': 'barra.ver',
      'POST barra/items/:id/listo': 'barra.ver',
      'POST barra/items/:id/entregado': 'barra.ver',
      'POST barra/cuentas/:id/todo-listo': 'barra.ver',
    };
    for (const [nombre, permiso] of Object.entries(flujoMesa)) {
      expect(permisoDe(nombre), nombre).toBe(permiso);
    }
    // En caja también las lecturas exigen permiso: muestran dinero
    const caja: Record<string, string> = {
      'GET caja/turno-actual': 'caja.abrir_cerrar',
      'GET caja/denominaciones': 'caja.abrir_cerrar',
      'GET caja/motivos': 'caja.movimientos',
      'POST caja/turnos': 'caja.abrir_cerrar',
      'POST caja/movimientos': 'caja.movimientos',
      'GET caja/reporte-x': 'caja.ver_esperado',
      // Historial de cajas: muestra esperado y diferencia, como el reporte X
      'GET caja/historial': 'caja.ver_esperado',
      'GET caja/turnos/:id/reporte': 'caja.ver_esperado',
      'POST caja/turnos/:id/arqueo': 'caja.abrir_cerrar',
      'POST caja/turnos/:id/cerrar': 'caja.abrir_cerrar',
    };
    for (const [nombre, permiso] of Object.entries(caja)) {
      expect(permisoDe(nombre), nombre).toBe(permiso);
    }
    expect(rutas.filter((r) => /^\w+ caja\//.test(r.nombre)).map((r) => r.nombre).sort()).toEqual(
      Object.keys(caja).sort(),
    );
  });
});
