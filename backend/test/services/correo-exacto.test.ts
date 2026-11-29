import { PGlite } from '@electric-sql/pglite';
import { HttpStatus } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../src/database/prisma.service.js';
import type { IntentosModel } from '../../src/models/intentos.model.js';
import { UsuariosModel } from '../../src/models/usuarios.model.js';
import { AuthService } from '../../src/services/auth.service.js';
import type { BitacoraService } from '../../src/services/bitacora.service.js';
import type { SesionesService } from '../../src/services/sesiones.service.js';

const ID_DUENO = '01950000-0000-7000-8000-000000000100';
const ID_BORRADO = '01950000-0000-7000-8000-000000000101';

/** La consulta del correo se ejecuta contra un PostgreSQL real en memoria (PGlite). */
describe('Búsqueda del usuario por correo: igualdad exacta', () => {
  let base: PGlite;
  const consultas: string[] = [];
  const buscados: string[] = [];
  let modelo: UsuariosModel;

  beforeAll(async () => {
    base = new PGlite();
    await base.exec(`
      CREATE TABLE usuario (id uuid PRIMARY KEY, correo varchar(160), eliminado_en timestamptz);
      INSERT INTO usuario VALUES
        ('${ID_DUENO}', 'Dueno@ElJunte.demo', NULL),
        ('${ID_BORRADO}', 'borrado@eljunte.demo', now());
    `);

    const prisma = {
      $queryRaw: async (partes: TemplateStringsArray, ...valores: unknown[]) => {
        const sql = partes.reduce((acc, parte, i) => acc + (i === 0 ? '' : `$${i}`) + parte, '');
        consultas.push(sql);
        return (await base.query(sql, valores)).rows;
      },
      usuario: {
        findUnique: async ({ where }: { where: { id: string } }) => {
          buscados.push(where.id);
          return { id: where.id };
        },
      },
    };
    modelo = new UsuariosModel(prisma as unknown as PrismaService);
  }, 60_000);

  afterAll(async () => {
    await base.close();
  });

  it('encuentra el correo exacto sin importar mayúsculas, con una consulta parametrizada y sin LIKE', async () => {
    await expect(modelo.buscarPorCorreo('dueno@eljunte.demo')).resolves.toMatchObject({ id: ID_DUENO });
    expect(consultas.at(-1)).toContain('lower(correo) = $1');
    expect(consultas.at(-1)).toContain('eliminado_en IS NULL');
    expect(consultas.at(-1)).not.toMatch(/like/i);
  });

  it.each(['due_o@eljunte.demo', '_____@eljunte.demo', '%@eljunte.demo', 'borrado@eljunte.demo'])(
    'no encuentra a nadie con %s',
    async (correo) => {
      buscados.length = 0;
      await expect(modelo.buscarPorCorreo(correo)).resolves.toBeNull();
      expect(buscados).toEqual([]);
    },
  );

  it.each(['due_o@eljunte.demo', '_____@eljunte.demo'])('ingresar con %s responde 401', async (correo) => {
    const auth = new AuthService(
      modelo,
      { crear: vi.fn() } as unknown as SesionesService,
      { registrar: vi.fn() } as unknown as IntentosModel,
      { registrar: vi.fn() } as unknown as BitacoraService,
    );

    await expect(
      auth.ingresarConContrasena({ correo, contrasena: 'DemoTaco2026' }, { ip: null, agenteUsuario: null }),
    ).rejects.toMatchObject({ codigo: 'CREDENCIALES_INCORRECTAS', estadoHttp: HttpStatus.UNAUTHORIZED });
  });
});
