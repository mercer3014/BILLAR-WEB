'use client';

import { useState } from 'react';
import {
  PERMISOS,
  crearUsuarioSchema,
  guardarRolSchema,
  tienePermiso,
  type CrearUsuario,
  type GuardarRol,
  type RolDetalle,
  type UsuarioAdministrado,
} from '@taco/shared';
import { useSesion } from '@/components/providers/contexto-sesion';
import { Boton } from '@/components/ui/boton';
import { CampoClave, CampoCorreo, CampoNombre, CampoPin, CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar, confirmar } from '@/components/ui/dialogo';
import {
  CLAVE_ROLES,
  CLAVE_USUARIOS,
  useInvalidarAjustes,
  useRoles,
  useUsuariosAdmin,
} from '@/hooks/use-ajustes';
import {
  actualizarAsignacionUsuario,
  cambiarEstadoUsuario,
  crearRol,
  crearUsuario,
  desbloquearUsuario,
  eliminarRol,
  forzarCambioClaveUsuario,
  actualizarRol,
} from '@/services/usuarios.service';
import { formatoFechaHoraCorta } from '@/utils/fecha';
import { EstadoCarga, EstadoError, MarcoAjustes } from './estado-carga';

const ID_USUARIO = 'form-usuario-nuevo';
const ID_ROL = 'form-rol';

export function SeccionUsuariosRoles() {
  const { usuario } = useSesion();
  const usuariosQ = useUsuariosAdmin(true);
  const rolesQ = useRoles(true);
  const invalidar = useInvalidarAjustes();
  const [pestaña, setPestaña] = useState<'usuarios' | 'roles'>('usuarios');
  const [dialogoUsuario, setDialogoUsuario] = useState(false);
  const [dialogoRol, setDialogoRol] = useState<RolDetalle | 'nuevo' | null>(null);
  const [usuarioNuevo, setUsuarioNuevo] = useState<Partial<CrearUsuario>>({ rolId: '' });
  const [rolBorrador, setRolBorrador] = useState<GuardarRol>({ nombre: '', descripcion: null, permisos: {} });
  const [enviando, setEnviando] = useState(false);
  const [erroresUsuario, setErroresUsuario] = useState<Record<string, string>>({});
  const [erroresRol, setErroresRol] = useState<Record<string, string>>({});

  const permisosVisibles = PERMISOS.filter(
    (p) => usuario.usuario.esPropietario || tienePermiso(usuario.permisos, p.codigo),
  );

  const crearUsuarioHandler = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    const parsed = crearUsuarioSchema.safeParse(usuarioNuevo);
    if (!parsed.success) {
      const mapa: Record<string, string> = {};
      for (const issue of parsed.error.issues) mapa[String(issue.path[0] ?? '_')] = issue.message;
      setErroresUsuario(mapa);
      return;
    }
    setErroresUsuario({});
    setEnviando(true);
    try {
      await crearUsuario(parsed.data);
      setDialogoUsuario(false);
      invalidar([CLAVE_USUARIOS]);
      await avisar({ titulo: 'Usuario creado', mensaje: 'La persona ya puede ingresar según el acceso indicado.' });
    } catch (err) {
      await avisar({
        titulo: 'No se creó',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    } finally {
      setEnviando(false);
    }
  };

  const guardarRol = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enviando || !dialogoRol) return;
    const parsed = guardarRolSchema.safeParse(rolBorrador);
    if (!parsed.success) {
      const mapa: Record<string, string> = {};
      for (const issue of parsed.error.issues) mapa[String(issue.path[0] ?? '_')] = issue.message;
      setErroresRol(mapa);
      return;
    }
    setErroresRol({});
    setEnviando(true);
    try {
      if (dialogoRol === 'nuevo') await crearRol(parsed.data);
      else await actualizarRol(dialogoRol.id, parsed.data);
      setDialogoRol(null);
      invalidar([CLAVE_ROLES, CLAVE_USUARIOS]);
      await avisar({ titulo: 'Rol guardado', mensaje: 'Los permisos quedaron actualizados.' });
    } catch (err) {
      await avisar({
        titulo: 'No se guardó',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    } finally {
      setEnviando(false);
    }
  };

  const accionUsuario = async (u: UsuarioAdministrado, accion: 'desbloquear' | 'forzar-clave' | 'toggle') => {
    try {
      if (accion === 'desbloquear') await desbloquearUsuario(u.id);
      else if (accion === 'forzar-clave') {
        const ok = await confirmar({
          titulo: 'Forzar cambio de clave',
          mensaje: `${u.nombre} deberá elegir una contraseña nueva al ingresar.`,
          confirmarTexto: 'Forzar cambio',
        });
        if (!ok) return;
        await forzarCambioClaveUsuario(u.id);
      } else if (accion === 'toggle') {
        if (u.esPropietario) {
          await avisar({ titulo: 'No permitido', mensaje: 'No puedes desactivar al propietario.' });
          return;
        }
        if (u.activo) {
          const ok = await confirmar({
            titulo: 'Desactivar usuario',
            mensaje: `${u.nombre} no podrá ingresar hasta que lo reactives.`,
            confirmarTexto: 'Desactivar',
          });
          if (!ok) return;
        }
        await cambiarEstadoUsuario(u.id, { activo: !u.activo });
      }
      invalidar([CLAVE_USUARIOS]);
    } catch (err) {
      await avisar({
        titulo: 'No se completó',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    }
  };

  const cambiarRolUsuario = async (u: UsuarioAdministrado, rolId: string) => {
    const rol = rolesQ.data?.find((r) => r.id === rolId);
    if (!rol) return;
    try {
      await actualizarAsignacionUsuario(u.id, { rolId, activo: u.asignacion?.activo ?? true });
      invalidar([CLAVE_USUARIOS]);
    } catch (err) {
      await avisar({
        titulo: 'No se asignó',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    }
  };

  const borrarRol = async (r: RolDetalle) => {
    if (r.esSistema) {
      await avisar({ titulo: 'Rol del sistema', mensaje: 'Este rol no se puede eliminar.' });
      return;
    }
    const ok = await confirmar({
      titulo: 'Eliminar rol',
      mensaje: `«${r.nombre}» se quitará si no tiene asignaciones.`,
      confirmarTexto: 'Eliminar',
    });
    if (!ok) return;
    try {
      await eliminarRol(r.id);
      invalidar([CLAVE_ROLES]);
    } catch (err) {
      await avisar({
        titulo: 'No se eliminó',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    }
  };

  const abrirRol = (r: RolDetalle | 'nuevo') => {
    if (r === 'nuevo') {
      setRolBorrador({ nombre: '', descripcion: null, permisos: {} });
    } else {
      setRolBorrador({ nombre: r.nombre, descripcion: r.descripcion, permisos: { ...r.permisos } });
    }
    setDialogoRol(r);
  };

  const cargando = usuariosQ.isLoading || rolesQ.isLoading;
  const error = usuariosQ.error ?? rolesQ.error;
  if (cargando) return <EstadoCarga />;
  if (error) {
    return (
      <EstadoError
        mensaje={error.message}
        onReintentar={() => {
          void usuariosQ.refetch();
          void rolesQ.refetch();
        }}
      />
    );
  }

  const usuarios = usuariosQ.data ?? [];
  const roles = rolesQ.data ?? [];

  return (
    <MarcoAjustes titulo="Usuarios y roles" descripcion="Acceso a la sucursal, PIN y permisos por rol.">
      <div className="flex flex-wrap gap-2 border-b border-[var(--lin)] pb-3" role="group" aria-label="Usuarios o roles">
        <Boton
          variante={pestaña === 'usuarios' ? 'primario' : 'secundario'}
          aria-pressed={pestaña === 'usuarios'}
          onClick={() => setPestaña('usuarios')}
        >
          Usuarios
        </Boton>
        <Boton
          variante={pestaña === 'roles' ? 'primario' : 'secundario'}
          aria-pressed={pestaña === 'roles'}
          onClick={() => setPestaña('roles')}
        >
          Roles
        </Boton>
      </div>

      {pestaña === 'usuarios' ? (
        <>
          <Boton
            variante="primario"
            onClick={() => {
              setUsuarioNuevo({ rolId: roles[0]?.id ?? '', nombres: '', apellidos: '' });
              setDialogoUsuario(true);
            }}
          >
            Nuevo usuario
          </Boton>
          <ul className="divide-y divide-[var(--lin)] border border-[var(--linf)] bg-[var(--sup)]">
            {usuarios.map((u) => (
              <li key={u.id} className="flex flex-col gap-3 px-4 py-4 lg:flex-row lg:items-center">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-[var(--txt)]">
                    {u.nombre}
                    {u.esTuUsuario ? ' (tú)' : ''}
                    {u.esPropietario ? ' · Propietario' : ''}
                  </p>
                  <p className="text-sm text-[var(--sec)]">
                    {u.correo ?? 'Sin correo'}
                    {u.asignacion ? ` · ${u.asignacion.rol}` : ' · Sin acceso a esta sucursal'}
                    {u.bloqueado ? ' · Bloqueado' : ''}
                    {u.ultimoIngresoEn ? ` · Último ingreso ${formatoFechaHoraCorta(u.ultimoIngresoEn)}` : ''}
                  </p>
                </div>
                {!u.esPropietario && u.asignacion ? (
                  <label className="flex min-h-[44px] min-w-[12rem] flex-col gap-1 text-sm">
                    <span className="etiqueta texto-secundario">Rol</span>
                    <select
                      className="min-h-[44px] border border-[var(--linf)] bg-[var(--bg)] px-3"
                      value={u.asignacion.rolId}
                      onChange={(e) => void cambiarRolUsuario(u, e.target.value)}
                      disabled={u.esTuUsuario}
                    >
                      {roles.filter((r) => r.activo).map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.nombre}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  {u.bloqueado ? (
                    <Boton
                      variante="secundario"
                      onClick={() => void accionUsuario(u, 'desbloquear')}
                      aria-label={`Desbloquear ${u.nombre}`}
                    >
                      Desbloquear
                    </Boton>
                  ) : null}
                  {u.tieneContrasena && !u.esPropietario ? (
                    <Boton
                      variante="secundario"
                      onClick={() => void accionUsuario(u, 'forzar-clave')}
                      aria-label={`Forzar cambio de clave de ${u.nombre}`}
                    >
                      Forzar cambio de clave
                    </Boton>
                  ) : null}
                  {!u.esPropietario ? (
                    <Boton
                      variante="fantasma"
                      onClick={() => void accionUsuario(u, 'toggle')}
                      aria-label={u.activo ? `Desactivar ${u.nombre}` : `Activar ${u.nombre}`}
                    >
                      {u.activo ? 'Desactivar' : 'Activar'}
                    </Boton>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <Boton variante="primario" onClick={() => abrirRol('nuevo')}>
            Nuevo rol
          </Boton>
          <ul className="divide-y divide-[var(--lin)] border border-[var(--linf)] bg-[var(--sup)]">
            {roles.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="font-semibold text-[var(--txt)]">{r.nombre}</p>
                  <p className="text-sm text-[var(--sec)]">
                    {r.usuarios} usuario{r.usuarios === 1 ? '' : 's'}
                    {r.esSistema ? ' · Sistema' : ''}
                    {!r.activo ? ' · Inactivo' : ''}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Boton variante="secundario" onClick={() => abrirRol(r)} aria-label={`Editar rol ${r.nombre}`}>
                    Editar
                  </Boton>
                  {!r.esSistema ? (
                    <Boton variante="fantasma" onClick={() => void borrarRol(r)} aria-label={`Eliminar rol ${r.nombre}`}>
                      Eliminar
                    </Boton>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <Dialogo
        abierto={dialogoUsuario}
        titulo="Nuevo usuario"
        mensaje="Indica correo con contraseña temporal o PIN de la sucursal."
        onCerrar={() => setDialogoUsuario(false)}
        amplio
        acciones={
          <>
            <Boton variante="fantasma" onClick={() => setDialogoUsuario(false)}>
              Cancelar
            </Boton>
            <Boton type="submit" form={ID_USUARIO} variante="primario" disabled={enviando} aria-busy={enviando}>
              Crear
            </Boton>
          </>
        }
      >
        <form id={ID_USUARIO} className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => void crearUsuarioHandler(e)}>
          <CampoNombre
            etiqueta="Nombres"
            valor={usuarioNuevo.nombres ?? ''}
            onCambio={(v) => setUsuarioNuevo((p) => ({ ...p, nombres: v }))}
            mensajeError={erroresUsuario.nombres}
            disabled={enviando}
          />
          <CampoNombre
            etiqueta="Apellidos"
            valor={usuarioNuevo.apellidos ?? ''}
            onCambio={(v) => setUsuarioNuevo((p) => ({ ...p, apellidos: v }))}
            mensajeError={erroresUsuario.apellidos}
            disabled={enviando}
          />
          <CampoCorreo
            etiqueta="Correo (opcional)"
            autoComplete="off"
            valor={usuarioNuevo.correo ?? ''}
            onCambio={(v) => setUsuarioNuevo((p) => ({ ...p, correo: v || undefined }))}
          />
          <CampoClave
            etiqueta="Contraseña temporal"
            autoComplete="new-password"
            valor={usuarioNuevo.contrasena ?? ''}
            onCambio={(v) => setUsuarioNuevo((p) => ({ ...p, contrasena: v || undefined }))}
          />
          <CampoPin
            etiqueta="PIN (opcional)"
            valor={usuarioNuevo.pin ?? ''}
            mostrarTeclado={false}
            onCambio={(v) => setUsuarioNuevo((p) => ({ ...p, pin: v || undefined }))}
          />
          <label className="flex min-h-[44px] flex-col gap-1 text-sm sm:col-span-2">
            <span className="etiqueta texto-secundario">Rol en esta sucursal</span>
            <select
              className="min-h-[44px] border border-[var(--linf)] bg-[var(--bg)] px-3"
              value={usuarioNuevo.rolId ?? ''}
              onChange={(e) => setUsuarioNuevo((p) => ({ ...p, rolId: e.target.value }))}
            >
              {roles.filter((r) => r.activo).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nombre}
                </option>
              ))}
            </select>
          </label>
        </form>
      </Dialogo>

      <Dialogo
        abierto={dialogoRol !== null}
        titulo={dialogoRol === 'nuevo' ? 'Nuevo rol' : 'Editar rol'}
        mensaje="Solo puedes conceder permisos que tú ya tienes."
        onCerrar={() => setDialogoRol(null)}
        amplio
        acciones={
          <>
            <Boton variante="fantasma" onClick={() => setDialogoRol(null)}>
              Cancelar
            </Boton>
            <Boton type="submit" form={ID_ROL} variante="primario" disabled={enviando} aria-busy={enviando}>
              Guardar
            </Boton>
          </>
        }
      >
        <form id={ID_ROL} className="flex flex-col gap-4" onSubmit={(e) => void guardarRol(e)}>
          <CampoTexto
            etiqueta="Nombre"
            valor={rolBorrador.nombre}
            onCambio={(v) => setRolBorrador((p) => ({ ...p, nombre: v }))}
            mensajeError={erroresRol.nombre}
            disabled={enviando}
          />
          <div className="max-h-[min(50vh,24rem)] overflow-y-auto border border-[var(--linf)]">
            <ul className="divide-y divide-[var(--lin)]">
              {permisosVisibles.map((p) => {
                const activo = rolBorrador.permisos[p.codigo] !== undefined && rolBorrador.permisos[p.codigo] !== 'false';
                return (
                  <li key={p.codigo} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                    <div>
                      <p className="text-[var(--txt)]">{p.descripcion}</p>
                      <p className="text-xs text-[var(--sec)]">{p.codigo}</p>
                    </div>
                    <Boton
                      variante={activo ? 'primario' : 'secundario'}
                      aria-pressed={activo}
                      aria-label={`${activo ? 'Concedido' : 'Sin conceder'}: ${p.descripcion}`}
                      onClick={() =>
                        setRolBorrador((prev) => {
                          const permisos = { ...prev.permisos };
                          if (activo) delete permisos[p.codigo];
                          else permisos[p.codigo] = p.tipo === 'ALCANCE' ? 'SUCURSAL' : p.tipo === 'BOOLEANO' ? 'true' : 'SIN_LIMITE';
                          return { ...prev, permisos };
                        })
                      }
                    >
                      {activo ? 'Concedido' : 'Sin conceder'}
                    </Boton>
                  </li>
                );
              })}
            </ul>
          </div>
        </form>
      </Dialogo>
    </MarcoAjustes>
  );
}