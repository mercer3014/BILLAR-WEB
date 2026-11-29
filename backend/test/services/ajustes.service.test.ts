import { HttpStatus } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { crearTarifaSchema } from '@taco/shared';
import type { RolesModel } from '../../src/models/roles.model.js';
import type { UsuariosAdminModel } from '../../src/models/usuarios-admin.model.js';
import { RolesService } from '../../src/services/roles.service.js';
import { UsuariosService } from '../../src/services/usuarios.service.js';
import type { ContextoSolicitud } from '../../src/types/contexto-solicitud.js';
import type { AuthService } from '../../src/services/auth.service.js';
import type { BitacoraService } from '../../src/services/bitacora.service.js';
import type { UsuariosModel } from '../../src/models/usuarios.model.js';

const ORG_ID = '01950000-0000-7000-8000-000000000001';
const SUC_ID = '01950000-0000-7000-8000-000000000010';
const ROL_CAJERO = '01950000-0000-7000-8000-000000000201';
const ROL_DUENO_ID = '01950000-0000-7000-8000-000000000202';
const USUARIO_DUENO = '01950000-0000-7000-8000-000000000100';

const CTX_ENCARGADO: ContextoSolicitud = {
  usuarioId: '01950000-0000-7000-8000-000000000101',
  organizacionId: ORG_ID,
  sucursalId: SUC_ID,
  sesionId: '01950000-0000-7000-8000-000000000500',
  dispositivoId: null,
  permisos: { 'usuarios.gestionar': 'true', 'mesas.editar': 'true' },
  esPropietario: false,
  ip: null,
  agenteUsuario: null,
};

function rolDueno() {
  return {
    id: ROL_DUENO_ID,
    nombre: 'Dueño',
    descripcion: null,
    es_sistema: true,
    estado: 'ACTIVO' as const,
    permisos: [{ valor: 'true', permiso: { codigo: 'usuarios.gestionar' } }],
    asignaciones: [{ sucursal_id: SUC_ID }],
  };
}

function usuarioDuenoActivo() {
  return {
    id: USUARIO_DUENO,
    correo: 'dueno@x.bo',
    hash_contrasena: 'x',
    es_propietario: true,
    estado: 'ACTIVO' as const,
    debe_cambiar_clave: false,
    bloqueado_hasta: null,
    bloqueo_permanente: false,
    ultimo_ingreso_en: null,
    persona: { nombres: 'Dueño', apellidos: null },
    sucursales: [
      {
        sucursal_id: SUC_ID,
        estado: 'ACTIVO' as const,
        hash_pin: null,
        nivel_bloqueo_pin: 0,
        pin_bloqueado_hasta: null,
        rol: rolDueno(),
      },
    ],
  };
}

describe('Ajustes — reglas de usuarios y roles', () => {
  it('403 si el rol nuevo excede los permisos del solicitante', async () => {
    const roles = {
      buscar: vi.fn().mockResolvedValue(rolDueno()),
      crear: vi.fn(),
      idsPermisos: vi.fn(),
    };
    const servicio = new RolesService(roles as unknown as RolesModel, { registrar: vi.fn() } as unknown as BitacoraService);

    await expect(
      servicio.crear(CTX_ENCARGADO, {
        nombre: 'Supervisor',
        descripcion: null,
        permisos: { 'usuarios.gestionar': 'true', 'sucursales.gestionar': 'true' },
      }),
    ).rejects.toMatchObject({ estadoHttp: HttpStatus.FORBIDDEN, codigo: 'PERMISOS_EXCEDIDOS' });
  });

  it('409 al desactivar al último Dueño activo', async () => {
    const admin = {
      buscar: vi.fn().mockResolvedValue(usuarioDuenoActivo()),
      contarDuenosActivos: vi.fn().mockResolvedValue(0),
      conOrganizacionBloqueada: vi.fn(),
    };
    const servicio = new UsuariosService(
      {} as UsuariosModel,
      admin as unknown as UsuariosAdminModel,
      { buscar: vi.fn() } as unknown as RolesModel,
      {} as AuthService,
      { registrar: vi.fn() } as unknown as BitacoraService,
    );

    await expect(servicio.cambiarEstado(CTX_ENCARGADO, USUARIO_DUENO, { activo: false })).rejects.toMatchObject({
      estadoHttp: HttpStatus.CONFLICT,
      codigo: 'ULTIMO_DUENO',
    });
  });
});

describe('Tarifas — esquema rechaza franjas solapadas', () => {
  it('400 con mensaje de solape', () => {
    const r = crearTarifaSchema.safeParse({
      nombre: 'General',
      modalidad: 'POR_HORA',
      minutosBloque: 15,
      minutosTolerancia: 0,
      minutosMinimo: 0,
      redondeo: 0,
      precioPaquete: null,
      minutosPaquete: null,
      franjas: [
        { nombre: 'Día', diasSemana: [1, 2, 3, 4, 5, 6, 7], horaInicio: '09:00', horaFin: '18:00', precioHora: 10 },
        { nombre: 'Tarde', diasSemana: [1, 2, 3, 4, 5, 6, 7], horaInicio: '17:00', horaFin: '22:00', precioHora: 12 },
      ],
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues.some((i) => String(i.message).includes('solapan'))).toBe(true);
    }
  });
});