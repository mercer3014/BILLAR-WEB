import { HttpStatus } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../src/database/prisma.service.js';
import { UsuariosModel, type UsuarioBloqueosFila } from '../../src/models/usuarios.model.js';
import type { AuthService } from '../../src/services/auth.service.js';
import type { BitacoraService } from '../../src/services/bitacora.service.js';
import type { RolesModel } from '../../src/models/roles.model.js';
import type { UsuariosAdminModel } from '../../src/models/usuarios-admin.model.js';
import { UsuariosService } from '../../src/services/usuarios.service.js';
import type { ContextoSolicitud } from '../../src/types/contexto-solicitud.js';

const ORG_ID = '01950000-0000-7000-8000-000000000001';
const SUC_ID = '01950000-0000-7000-8000-000000000010';
const USUARIO_ID = '01950000-0000-7000-8000-000000000100';

const CTX: ContextoSolicitud = {
  usuarioId: '01950000-0000-7000-8000-000000000101',
  organizacionId: ORG_ID,
  sucursalId: SUC_ID,
  sesionId: '01950000-0000-7000-8000-000000000500',
  dispositivoId: null,
  permisos: { 'usuarios.gestionar': 'true' },
  esPropietario: false,
  ip: null,
  agenteUsuario: null,
};

const BLOQUEADO: UsuarioBloqueosFila = {
  id: USUARIO_ID,
  intentos_fallidos: 0,
  nivel_bloqueo: 4,
  bloqueado_hasta: null,
  bloqueo_permanente: true,
  sucursales: [{ intentos_pin: 0, nivel_bloqueo_pin: 4, pin_bloqueado_hasta: null }],
};

function crearEntorno(fila: UsuarioBloqueosFila | null) {
  const modelo = {
    buscarBloqueos: vi.fn().mockResolvedValue(fila),
    desbloquear: vi.fn().mockResolvedValue(undefined),
  };
  const bitacora = { registrar: vi.fn().mockResolvedValue(undefined) };
  const servicio = new UsuariosService(
    modelo as unknown as UsuariosModel,
    {} as UsuariosAdminModel,
    {} as RolesModel,
    {} as AuthService,
    bitacora as unknown as BitacoraService,
  );
  return { servicio, modelo, bitacora };
}

describe('Desbloquear un usuario', () => {
  it('reinicia el nivel y lo deja en la bitácora', async () => {
    const { servicio, modelo, bitacora } = crearEntorno(BLOQUEADO);

    await servicio.desbloquear(CTX, USUARIO_ID);

    expect(modelo.buscarBloqueos).toHaveBeenCalledWith(ORG_ID, SUC_ID, USUARIO_ID);
    expect(modelo.desbloquear).toHaveBeenCalledWith(SUC_ID, USUARIO_ID);
    expect(bitacora.registrar).toHaveBeenCalledWith(
      CTX,
      expect.objectContaining({
        modulo: 'usuarios',
        accion: 'desbloquear',
        entidad_id: USUARIO_ID,
        datos_antes: expect.objectContaining({ nivel_bloqueo: 4, bloqueo_permanente: true, nivel_bloqueo_pin: 4 }),
      }),
    );
  });

  it('404 si es de otra organización, o de otra sucursal y quien pide no es propietario', async () => {
    for (const fila of [null, { ...BLOQUEADO, sucursales: [] }]) {
      const { servicio, modelo } = crearEntorno(fila);
      await expect(servicio.desbloquear(CTX, USUARIO_ID)).rejects.toMatchObject({ estadoHttp: HttpStatus.NOT_FOUND });
      expect(modelo.desbloquear).not.toHaveBeenCalled();
    }

    const { servicio, modelo } = crearEntorno({ ...BLOQUEADO, sucursales: [] });
    await servicio.desbloquear({ ...CTX, esPropietario: true }, USUARIO_ID);
    expect(modelo.desbloquear).toHaveBeenCalled();
  });

  it('el modelo limpia contraseña y PIN, este último solo en la sucursal actual', async () => {
    const prisma = {
      usuario: { update: vi.fn().mockReturnValue('u') },
      usuarioSucursal: { updateMany: vi.fn().mockReturnValue('us') },
      $transaction: vi.fn().mockResolvedValue([]),
    };

    await new UsuariosModel(prisma as unknown as PrismaService).desbloquear(SUC_ID, USUARIO_ID);

    expect(prisma.usuario.update).toHaveBeenCalledWith({
      where: { id: USUARIO_ID },
      data: { intentos_fallidos: 0, nivel_bloqueo: 0, bloqueado_hasta: null, bloqueo_permanente: false },
    });
    expect(prisma.usuarioSucursal.updateMany).toHaveBeenCalledWith({
      where: { usuario_id: USUARIO_ID, sucursal_id: SUC_ID },
      data: { intentos_pin: 0, nivel_bloqueo_pin: 0, pin_bloqueado_hasta: null },
    });
    expect(prisma.$transaction).toHaveBeenCalledWith(['u', 'us']);
  });
});
