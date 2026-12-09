'use client';

import { useMemo, useState } from 'react';
import {
  PERMISOS,
  cambiarPinSchema,
  crearUsuarioSchema,
  guardarRolSchema,
  permisosExcedidos,
  tienePermiso,
  type CrearUsuario,
  type DefinicionPermiso,
  type GuardarRol,
  type RolDetalle,
  type UsuarioAdministrado,
} from '@taco/shared';
import { useSesion } from '@/components/providers/contexto-sesion';
import { Boton } from '@/components/ui/boton';
import { CLASE_CONTROL_COMPACTO } from '@/components/ui/campo';
import { CampoClave, CampoCorreo, CampoNombre, CampoPin, CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar, confirmar } from '@/components/ui/dialogo';
import { Icono } from '@/components/ui/icono';
import { BotonIcono } from '@/components/ui/boton-icono';
import {
  CLAVE_ROLES,
  CLAVE_USUARIOS,
  useInvalidarAjustes,
  useRoles,
  useUsuariosAdmin,
} from '@/hooks/use-ajustes';
import {
  actualizarAsignacionUsuario,
  actualizarRol,
  cambiarEstadoUsuario,
  cambiarPinUsuario,
  crearRol,
  crearUsuario,
  desbloquearUsuario,
  eliminarRol,
  forzarCambioClaveUsuario,
} from '@/services/usuarios.service';
import { formatoFechaHoraCorta } from '@/utils/fecha';
import { EstadoCarga, EstadoError, MarcoAjustes } from './estado-carga';

const ID_USUARIO = 'form-usuario-nuevo';
const ID_ROL = 'form-rol-nuevo';
const ID_PIN = 'form-cambiar-pin';

const COLORES_AVATAR = ['#b45309', '#1d4ed8', '#b91c1c', '#047857', '#6d28d9', '#4b5563'] as const;

const OPCIONES_PORCENTAJE = ['5', '10', '20', '50', 'SIN_LIMITE'] as const;
const OPCIONES_MONTO = ['100', '300', '1000', 'SIN_LIMITE'] as const;
const OPCIONES_ALCANCE = ['SUCURSAL', 'TODAS'] as const;

function inicialesDe(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  if (partes.length === 1) return partes[0]!.slice(0, 2).toUpperCase();
  return `${partes[0]![0] ?? ''}${partes[1]![0] ?? ''}`.toUpperCase();
}

function colorAvatar(clave: string): string {
  let hash = 0;
  for (let i = 0; i < clave.length; i += 1) hash = (hash * 31 + clave.charCodeAt(i)) >>> 0;
  return COLORES_AVATAR[hash % COLORES_AVATAR.length]!;
}

function etiquetaValorPermiso(p: DefinicionPermiso, valor: string | undefined): string {
  if (!valor || valor.toLowerCase() === 'false') return '';
  if (p.tipo === 'BOOLEANO') return 'Sí';
  if (valor === 'SIN_LIMITE') return 'Sin límite';
  if (p.tipo === 'PORCENTAJE') return `${valor} %`;
  if (p.tipo === 'MONTO') return `Bs ${valor}`;
  if (p.tipo === 'ALCANCE') return valor === 'TODAS' ? 'Todas' : 'Su sucursal';
  return valor;
}

function MarcaPermiso({
  permiso,
  activo,
  etiqueta,
}: {
  permiso: DefinicionPermiso;
  activo: boolean;
  etiqueta: string;
}) {
  if (permiso.tipo === 'BOOLEANO' && activo) {
    return (
      <span className="flex size-6 shrink-0 items-center justify-center rounded-xs bg-[var(--libre)] text-[var(--bg)]" aria-hidden>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square">
          <path d="M5 12l5 5L20 7" />
        </svg>
      </span>
    );
  }
  if (activo) {
    return <span className="cifras-sm shrink-0 whitespace-nowrap font-semibold text-[var(--txt)]">{etiqueta}</span>;
  }
  return <span className="block size-6 shrink-0 rounded-xs border border-dashed border-[var(--linf)]" aria-hidden />;
}

function colorBadgeRol(u: UsuarioAdministrado): string {
  if (!u.activo) return 'var(--sec)';
  if (u.bloqueado || u.esPropietario) return 'var(--ocupada)';
  const rol = u.asignacion?.rol.toLowerCase() ?? '';
  if (rol.includes('encarg')) return 'var(--excedida)';
  return 'var(--pano)';
}

export function SeccionUsuariosRoles() {
  const { usuario } = useSesion();
  const usuariosQ = useUsuariosAdmin(true);
  const rolesQ = useRoles(true);
  const invalidar = useInvalidarAjustes();

  const [seleccionadoId, setSeleccionadoId] = useState<string | null>(null);
  const [borradoresRoles, setBorradoresRoles] = useState<Record<string, Record<string, string>>>({});
  const [guardandoMatriz, setGuardandoMatriz] = useState(false);

  const [dialogoUsuario, setDialogoUsuario] = useState(false);
  const [usuarioNuevo, setUsuarioNuevo] = useState<Partial<CrearUsuario>>({ rolId: '' });
  const [erroresUsuario, setErroresUsuario] = useState<Record<string, string>>({});

  const [dialogoRolNuevo, setDialogoRolNuevo] = useState(false);
  const [rolNuevo, setRolNuevo] = useState<GuardarRol>({ nombre: '', descripcion: null, permisos: {} });
  const [erroresRol, setErroresRol] = useState<Record<string, string>>({});

  const [dialogoPin, setDialogoPin] = useState<UsuarioAdministrado | null>(null);
  const [pinNuevo, setPinNuevo] = useState('');
  const [errorPin, setErrorPin] = useState('');

  const [enviando, setEnviando] = useState(false);

  const usuarios = useMemo(() => usuariosQ.data ?? [], [usuariosQ.data]);
  const roles = useMemo(() => rolesQ.data ?? [], [rolesQ.data]);
  const rolesActivos = useMemo(() => roles.filter((r) => r.activo), [roles]);

  const usuarioActivo = useMemo(() => {
    if (usuarios.length === 0) return null;
    if (seleccionadoId) {
      const encontrado = usuarios.find((u) => u.id === seleccionadoId);
      if (encontrado) return encontrado;
    }
    return usuarios[0] ?? null;
  }, [usuarios, seleccionadoId]);

  const permisosVisibles = useMemo(
    () => PERMISOS.filter((p) => usuario.usuario.esPropietario || tienePermiso(usuario.permisos, p.codigo)),
    [usuario.usuario.esPropietario, usuario.permisos],
  );

  const rolesModificados = Object.keys(borradoresRoles);
  const hayCambiosMatriz = rolesModificados.length > 0;

  const permisosDeRol = (r: RolDetalle): Record<string, string> => borradoresRoles[r.id] ?? r.permisos;

  const puedeOtorgar = (codigo: string, valor: string): boolean => {
    if (usuario.usuario.esPropietario) return true;
    return permisosExcedidos(usuario.permisos, { [codigo]: valor }).length === 0;
  };

  const alternarCeldaPermiso = (r: RolDetalle, p: DefinicionPermiso) => {
    const actuales = permisosDeRol(r);
    const valorActual = actuales[p.codigo];
    const estaVacio = !valorActual || valorActual.toLowerCase() === 'false';

    let siguienteValor: string | undefined;
    if (p.tipo === 'BOOLEANO') {
      siguienteValor = estaVacio ? 'true' : undefined;
    } else {
      const catalogo: readonly string[] =
        p.tipo === 'ALCANCE'
          ? OPCIONES_ALCANCE
          : p.tipo === 'PORCENTAJE'
            ? OPCIONES_PORCENTAJE
            : OPCIONES_MONTO;
      const permitidas = catalogo.filter((v) => puedeOtorgar(p.codigo, v));
      if (!valorActual || valorActual.toLowerCase() === 'false') {
        siguienteValor = permitidas[0];
      } else {
        const idx = permitidas.indexOf(valorActual);
        siguienteValor = idx >= 0 && idx < permitidas.length - 1 ? permitidas[idx + 1] : undefined;
      }
    }

    const nuevoMapa = { ...actuales };
    if (siguienteValor === undefined) delete nuevoMapa[p.codigo];
    else nuevoMapa[p.codigo] = siguienteValor;

    setBorradoresRoles((prev) => ({ ...prev, [r.id]: nuevoMapa }));
  };

  const guardarMatriz = async () => {
    if (!hayCambiosMatriz || guardandoMatriz) return;
    setGuardandoMatriz(true);
    try {
      for (const rolId of rolesModificados) {
        const rol = roles.find((r) => r.id === rolId);
        const permisos = borradoresRoles[rolId];
        if (!rol || !permisos) continue;
        const parsed = guardarRolSchema.safeParse({
          nombre: rol.nombre,
          descripcion: rol.descripcion,
          permisos,
        });
        if (!parsed.success) {
          throw new Error(parsed.error.issues[0]?.message ?? `Revisa los permisos de ${rol.nombre}.`);
        }
        await actualizarRol(rol.id, parsed.data);
      }
      setBorradoresRoles({});
      invalidar([CLAVE_ROLES, CLAVE_USUARIOS]);
      await avisar({ titulo: 'Permisos guardados', mensaje: 'Los cambios en la matriz de roles fueron aplicados.' });
    } catch (err) {
      await avisar({
        titulo: 'No se guardaron los permisos',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    } finally {
      setGuardandoMatriz(false);
    }
  };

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
      const creado = await crearUsuario(parsed.data);
      setDialogoUsuario(false);
      setSeleccionadoId(creado.id);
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

  const crearRolHandler = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    const parsed = guardarRolSchema.safeParse(rolNuevo);
    if (!parsed.success) {
      const mapa: Record<string, string> = {};
      for (const issue of parsed.error.issues) mapa[String(issue.path[0] ?? '_')] = issue.message;
      setErroresRol(mapa);
      return;
    }
    setErroresRol({});
    setEnviando(true);
    try {
      await crearRol(parsed.data);
      setDialogoRolNuevo(false);
      setRolNuevo({ nombre: '', descripcion: null, permisos: {} });
      invalidar([CLAVE_ROLES]);
      await avisar({
        titulo: 'Rol creado',
        mensaje: 'Ahora puedes activar sus permisos directamente en la matriz.',
      });
    } catch (err) {
      await avisar({
        titulo: 'No se creó el rol',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    } finally {
      setEnviando(false);
    }
  };

  const guardarPinHandler = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dialogoPin || enviando) return;
    const parsed = cambiarPinSchema.safeParse({ pin: pinNuevo });
    if (!parsed.success) {
      setErrorPin(parsed.error.issues[0]?.message ?? 'Escribe un PIN válido.');
      return;
    }
    setErrorPin('');
    setEnviando(true);
    try {
      await cambiarPinUsuario(dialogoPin.id, parsed.data);
      setDialogoPin(null);
      setPinNuevo('');
      invalidar([CLAVE_USUARIOS]);
      await avisar({ titulo: 'PIN actualizado', mensaje: `${dialogoPin.nombre} ya puede ingresar con su nuevo PIN.` });
    } catch (err) {
      await avisar({
        titulo: 'No se cambió el PIN',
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
    const rol = roles.find((r) => r.id === rolId);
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
    if (r.esSistema) return;
    const ok = await confirmar({
      titulo: 'Eliminar rol',
      mensaje: `«${r.nombre}» se quitará si no tiene usuarios asignados.`,
      confirmarTexto: 'Eliminar',
    });
    if (!ok) return;
    try {
      await eliminarRol(r.id);
      setBorradoresRoles((prev) => {
        const copia = { ...prev };
        delete copia[r.id];
        return copia;
      });
      invalidar([CLAVE_ROLES]);
    } catch (err) {
      await avisar({
        titulo: 'No se eliminó',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    }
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

  const rolUsuarioActivoId = usuarioActivo?.asignacion?.rolId ?? null;

  return (
    <MarcoAjustes titulo="Usuarios y roles" descripcion="Acceso a la sucursal, PIN y matriz de permisos por rol.">
      <div className="grid min-w-0 grid-cols-1 items-start gap-3 lg:grid-cols-12">
        {/* Columna izquierda: lista compacta de usuarios */}
        <section
          className="flex min-w-0 flex-col overflow-hidden rounded-md border border-[var(--linf)] bg-[var(--sup)] lg:col-span-4"
          aria-label="Lista de usuarios"
        >
          <header className="flex items-center justify-between gap-2 border-b border-[var(--lin)] px-3 py-2">
            <h3 className="etiqueta text-[var(--sec)]">Usuarios · {usuarios.length}</h3>
            <Boton
              variante="primario"
              className="!px-3"
              onClick={() => {
                setUsuarioNuevo({ rolId: rolesActivos[0]?.id ?? '', nombres: '', apellidos: '' });
                setErroresUsuario({});
                setDialogoUsuario(true);
              }}
            >
              + Nuevo
            </Boton>
          </header>

          <ul className="divide-y divide-[var(--lin)]">
            {usuarios.map((u) => {
              const seleccionado = u.id === usuarioActivo?.id;
              const badgeColor = colorBadgeRol(u);
              const textoRol = u.esPropietario
                ? 'DUEÑO'
                : u.asignacion?.rol
                  ? u.asignacion.rol.toUpperCase()
                  : 'SIN ROL';
              return (
                <li key={u.id}>
                  <button
                    type="button"
                    aria-current={seleccionado ? 'true' : undefined}
                    onClick={() => setSeleccionadoId(u.id)}
                    className={[
                      'flex min-h-[54px] w-full items-center justify-between gap-2 px-3 py-2 text-left',
                      seleccionado
                        ? 'bg-[var(--ele)]'
                        : 'hover:bg-[var(--ele)]/50',
                      !u.activo ? 'opacity-60' : '',
                    ].join(' ')}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                        style={{ backgroundColor: colorAvatar(u.id) }}
                        aria-hidden
                      >
                        {inicialesDe(u.nombre)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[var(--txt)]">
                          {u.nombre}
                          {u.esTuUsuario ? ' (tú)' : ''}
                        </p>
                        <p className="truncate text-xs text-[var(--sec)]">
                          {u.ultimoIngresoEn
                            ? formatoFechaHoraCorta(u.ultimoIngresoEn)
                            : (u.correo ?? 'Sin ingresos aún')}
                          {u.bloqueado ? ' · Bloqueado' : ''}
                        </p>
                      </div>
                    </div>
                    <span
                      className="min-w-0 max-w-[9rem] truncate rounded-xs border-2 px-1.5 py-0.5 text-xs font-bold tracking-[0.06em]"
                      style={{ borderColor: badgeColor, color: badgeColor }}
                    >
                      {textoRol}
                    </span>
                  </button>
                </li>
              );
            })}
            {usuarios.length === 0 ? (
              <li className="px-3 py-5 text-center text-sm text-[var(--sec)]">No hay usuarios registrados.</li>
            ) : null}
          </ul>

          <footer className="flex items-center gap-2 border-t border-[var(--lin)] px-3 py-2 text-xs text-[var(--sec)]">
            <Icono nombre="candado" tamano={14} className="text-[var(--sec)]" aria-hidden />
            <span>Cada PIN es único por sucursal</span>
          </footer>
        </section>

        {/* Columna derecha: ficha del usuario arriba + matriz de permisos por rol abajo */}
        <div className="flex min-w-0 flex-col gap-3 lg:col-span-8">
          {/* Ficha del usuario seleccionado */}
          {usuarioActivo ? (
            <section
              className="flex flex-col gap-2.5 rounded-md border border-[var(--linf)] bg-[var(--sup)] p-3"
              aria-label="Ficha del usuario"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="flex size-12 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                    style={{ backgroundColor: colorAvatar(usuarioActivo.id) }}
                    aria-hidden
                  >
                    {inicialesDe(usuarioActivo.nombre)}
                  </span>
                  <div className="min-w-0">
                    <p className="etiqueta text-[var(--sec)]">Usuario</p>
                    <h3 className="titulo-md truncate">
                      {usuarioActivo.nombre}
                      {usuarioActivo.esTuUsuario ? ' (tú)' : ''}
                    </h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--sec)]">
                      <span
                        className="rounded-xs border px-1.5 py-0.5 text-xs font-bold tracking-[0.06em]"
                        style={{
                          borderColor: colorBadgeRol(usuarioActivo),
                          color: colorBadgeRol(usuarioActivo),
                        }}
                      >
                        {usuarioActivo.esPropietario
                          ? 'DUEÑO'
                          : (usuarioActivo.asignacion?.rol.toUpperCase() ?? 'SIN ACCESO')}
                      </span>
                      <span>{usuarioActivo.correo ?? 'Solo ingreso con PIN'}</span>
                      {usuarioActivo.enOtrasSucursales ? <span>· Varias sucursales</span> : null}
                      {!usuarioActivo.activo ? <span className="text-[var(--ocupada)]">· Inactivo</span> : null}
                    </div>
                  </div>
                </div>

                {/* Bloque de PIN como s18.png */}
                {usuarioActivo.asignacion ? (
                  <div className="flex flex-col gap-1">
                    <span className="etiqueta text-[var(--sec)]">PIN</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <div className="flex min-h-[var(--control-h)] min-w-[7.5rem] items-center justify-between gap-2 rounded-sm border border-[var(--linf)] bg-[var(--bg)] px-3">
                        <span className="cifras-sm tracking-widest text-[var(--txt)]">
                          {usuarioActivo.asignacion.tienePin ? '• • • •' : 'Sin PIN'}
                        </span>
                        <Icono nombre="candado" tamano={15} className="text-[var(--sec)]" aria-hidden />
                      </div>
                      <Boton
                        variante="secundario"
                        className="!px-3"
                        onClick={() => {
                          setPinNuevo('');
                          setErrorPin('');
                          setDialogoPin(usuarioActivo);
                        }}
                      >
                        Cambiar
                      </Boton>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Rol en sucursal y acciones rápidas */}
              <div className="flex flex-wrap items-end justify-between gap-2 border-t border-[var(--lin)] pt-2.5">
                {!usuarioActivo.esPropietario && usuarioActivo.asignacion ? (
                  <label className="flex w-full min-w-0 max-w-full flex-col gap-1 text-sm sm:w-auto sm:min-w-[11rem] sm:max-w-xs">
                    <span className="etiqueta text-[var(--sec)]">Rol en esta sucursal</span>
                    <select
                      className="min-h-[var(--control-h)] w-full min-w-0 max-w-full rounded-sm border border-[var(--linf)] bg-[var(--bg)] px-2.5 text-sm text-[var(--txt)]"
                      value={usuarioActivo.asignacion.rolId}
                      onChange={(e) => void cambiarRolUsuario(usuarioActivo, e.target.value)}
                      disabled={usuarioActivo.esTuUsuario}
                    >
                      {rolesActivos.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.nombre}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <span className="text-xs text-[var(--sec)]">
                    {usuarioActivo.esPropietario
                      ? 'El propietario tiene todos los permisos en todas las sucursales.'
                      : 'Sin asignación en esta sucursal.'}
                  </span>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {usuarioActivo.bloqueado ? (
                    <Boton
                      variante="secundario"
                      className="!px-3"
                      onClick={() => void accionUsuario(usuarioActivo, 'desbloquear')}
                      aria-label={`Desbloquear ${usuarioActivo.nombre}`}
                    >
                      Desbloquear
                    </Boton>
                  ) : null}
                  {usuarioActivo.tieneContrasena && !usuarioActivo.esPropietario ? (
                    <Boton
                      variante="secundario"
                      className="!px-3"
                      onClick={() => void accionUsuario(usuarioActivo, 'forzar-clave')}
                      aria-label={`Forzar cambio de clave de ${usuarioActivo.nombre}`}
                    >
                      Forzar clave
                    </Boton>
                  ) : null}
                  {!usuarioActivo.esPropietario ? (
                    <Boton
                      variante="fantasma"
                      className="!px-3"
                      onClick={() => void accionUsuario(usuarioActivo, 'toggle')}
                      aria-label={usuarioActivo.activo ? `Desactivar ${usuarioActivo.nombre}` : `Activar ${usuarioActivo.nombre}`}
                    >
                      {usuarioActivo.activo ? 'Desactivar' : 'Activar'}
                    </Boton>
                  ) : null}
                </div>
              </div>
            </section>
          ) : null}

          {/* Matriz de permisos por rol (s18.png) */}
          <section className="flex min-w-0 flex-col overflow-hidden rounded-md border border-[var(--linf)] bg-[var(--sup)]" aria-label="Permisos por rol">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--lin)] px-3 py-2">
              <div className="flex flex-wrap items-baseline gap-2">
                <h3 className="etiqueta text-[var(--sec)]">Permisos por rol</h3>
                {usuarioActivo ? (
                  <span className="text-xs text-[var(--sec)]">
                    {usuarioActivo.nombre}
                    {usuarioActivo.asignacion ? ` · ${usuarioActivo.asignacion.rol}` : ''}
                  </span>
                ) : null}
              </div>
              <Boton
                variante="secundario"
                className="!px-3"
                onClick={() => {
                  setRolNuevo({ nombre: '', descripcion: null, permisos: {} });
                  setErroresRol({});
                  setDialogoRolNuevo(true);
                }}
              >
                + Nuevo rol
              </Boton>
            </header>

            <div className="flex flex-col gap-2.5 p-3 lg:hidden">
              {rolesActivos.some((r) => !r.esSistema) ? (
                <div className="flex flex-wrap gap-2">
                  {rolesActivos
                    .filter((r) => !r.esSistema)
                    .map((r) => (
                      <Boton
                        key={r.id}
                        variante="fantasma"
                        className="!px-3"
                        onClick={() => void borrarRol(r)}
                      >
                        Eliminar {r.nombre}
                      </Boton>
                    ))}
                </div>
              ) : null}
              <ul className="flex flex-col gap-2">
                {permisosVisibles.map((p) => (
                  <li key={p.codigo} className="flex min-w-0 flex-col gap-2 rounded-md border border-[var(--lin)] p-3">
                    <p className="break-words text-sm font-semibold text-[var(--txt)]">{p.descripcion}</p>
                    <div className="flex flex-wrap gap-2">
                      {rolesActivos.map((r) => {
                        const resaltado = r.id === rolUsuarioActivoId;
                        const mapa = permisosDeRol(r);
                        const valor = mapa[p.codigo];
                        const activo = valor !== undefined && valor !== '' && valor.toLowerCase() !== 'false';
                        const etiquetaVal = etiquetaValorPermiso(p, valor);
                        return (
                          <button
                            key={r.id}
                            type="button"
                            aria-pressed={activo}
                            disabled={guardandoMatriz}
                            onClick={() => alternarCeldaPermiso(r, p)}
                            aria-label={`${r.nombre} · ${p.descripcion}: ${activo ? etiquetaVal : 'Sin conceder'}`}
                            className={[
                              'inline-flex min-h-[var(--control-h)] max-w-full min-w-0 items-center gap-2 rounded-sm border px-2.5',
                              resaltado ? 'border-[var(--pano)] bg-[var(--pano)]/10' : 'border-[var(--linf)]',
                            ].join(' ')}
                          >
                            <span className="min-w-0 truncate text-sm font-semibold">{r.nombre}</span>
                            <MarcaPermiso permiso={p} activo={activo} etiqueta={etiquetaVal} />
                          </button>
                        );
                      })}
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="hidden max-h-[28rem] overflow-auto lg:block">
              <table className="w-full min-w-[34rem] border-collapse text-sm">
                <thead className="sticky top-0 z-10">
                  <tr className="border-b border-[var(--lin)] bg-[var(--bg)]">
                    <th scope="col" className="etiqueta px-3 py-2 text-left text-[var(--sec)]">
                      Permiso
                    </th>
                    {rolesActivos.map((r) => {
                      const resaltado = r.id === rolUsuarioActivoId;
                      return (
                        <th
                          key={r.id}
                          scope="col"
                          className={[
                            'w-28 px-2 py-2 text-center align-middle',
                            resaltado ? 'bg-[var(--ele)]' : '',
                          ].join(' ')}
                        >
                          <div className="flex flex-col items-center gap-0.5">
                            <span className="text-xs font-bold text-[var(--txt)]">{r.nombre}</span>
                            <span className="text-xs font-normal text-[var(--sec)]">
                              {r.usuarios} {r.usuarios === 1 ? 'usuario' : 'usuarios'}
                            </span>
                            {!r.esSistema ? (
                              <BotonIcono
                                icono="basurero"
                                peligro
                                tamano={16}
                                etiqueta={`Eliminar rol ${r.nombre}`}
                                onClick={() => void borrarRol(r)}
                              />
                            ) : null}
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--lin)]">
                  {permisosVisibles.map((p) => (
                    <tr key={p.codigo} className="h-11 hover:bg-[var(--ele)]/35">
                      <td className="px-3 py-1.5 text-xs text-[var(--txt)] sm:text-sm">{p.descripcion}</td>
                      {rolesActivos.map((r) => {
                        const resaltado = r.id === rolUsuarioActivoId;
                        const mapa = permisosDeRol(r);
                        const valor = mapa[p.codigo];
                        const activo = valor !== undefined && valor !== '' && valor.toLowerCase() !== 'false';
                        const etiquetaVal = etiquetaValorPermiso(p, valor);
                        return (
                          <td
                            key={r.id}
                            className={['px-1.5 py-0.5 text-center', resaltado ? 'bg-[var(--pano)]/10' : ''].join(' ')}
                          >
                            <button
                              type="button"
                              aria-pressed={activo}
                              disabled={guardandoMatriz}
                              onClick={() => alternarCeldaPermiso(r, p)}
                              aria-label={`${r.nombre} · ${p.descripcion}: ${activo ? etiquetaVal : 'Sin conceder'}`}
                              className="inline-flex min-h-[var(--control-h)] min-w-[var(--control-h)] items-center justify-center rounded-sm px-1.5"
                            >
                              <MarcaPermiso permiso={p} activo={activo} etiqueta={etiquetaVal} />
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--lin)] bg-[var(--ele)] px-3 py-2">
              <p className="text-xs text-[var(--sec)]">
                {hayCambiosMatriz
                  ? `Cambios sin guardar en ${rolesModificados.length} ${rolesModificados.length === 1 ? 'rol' : 'roles'}. Aplican a todos sus usuarios.`
                  : 'Toca cualquier celda para ajustar un permiso. Los cambios aplican a todos los usuarios del rol.'}
              </p>
              <div className="flex items-center gap-2">
                <Boton
                  variante="fantasma"
                  className="!px-3"
                  disabled={!hayCambiosMatriz || guardandoMatriz}
                  onClick={() => setBorradoresRoles({})}
                >
                  Descartar
                </Boton>
                <Boton
                  variante="primario"
                  className="!px-4"
                  disabled={!hayCambiosMatriz || guardandoMatriz}
                  aria-busy={guardandoMatriz}
                  onClick={() => void guardarMatriz()}
                >
                  {guardandoMatriz ? 'Guardando…' : 'Guardar'}
                </Boton>
              </div>
            </footer>
          </section>
        </div>
      </div>

      {/* Diálogo compacto: Nuevo usuario */}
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
        <form id={ID_USUARIO} className="grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-12 [&>*]:min-w-0" onSubmit={(e) => void crearUsuarioHandler(e)}>
          <div className="sm:col-span-4">
            <CampoNombre
              etiqueta="Nombres"
              valor={usuarioNuevo.nombres ?? ''}
              onCambio={(v) => setUsuarioNuevo((p) => ({ ...p, nombres: v }))}
              mensajeError={erroresUsuario.nombres}
              disabled={enviando}
            />
          </div>
          <div className="sm:col-span-4">
            <CampoNombre
              etiqueta="Apellidos"
              valor={usuarioNuevo.apellidos ?? ''}
              onCambio={(v) => setUsuarioNuevo((p) => ({ ...p, apellidos: v }))}
              mensajeError={erroresUsuario.apellidos}
              disabled={enviando}
            />
          </div>
          <label className="flex flex-col gap-0.5 text-sm sm:col-span-4">
            <span className="etiqueta-campo">Rol en esta sucursal</span>
            <select
              className={CLASE_CONTROL_COMPACTO}
              value={usuarioNuevo.rolId ?? ''}
              onChange={(e) => setUsuarioNuevo((p) => ({ ...p, rolId: e.target.value }))}
            >
              {rolesActivos.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nombre}
                </option>
              ))}
            </select>
          </label>
          <div className="sm:col-span-6">
            <CampoCorreo
              etiqueta="Correo (opcional)"
              autoComplete="off"
              valor={usuarioNuevo.correo ?? ''}
              onCambio={(v) => setUsuarioNuevo((p) => ({ ...p, correo: v || undefined }))}
              mensajeError={erroresUsuario.correo}
              disabled={enviando}
            />
          </div>
          <div className="sm:col-span-6">
            <CampoClave
              etiqueta="Contraseña temporal"
              autoComplete="new-password"
              valor={usuarioNuevo.contrasena ?? ''}
              onCambio={(v) => setUsuarioNuevo((p) => ({ ...p, contrasena: v || undefined }))}
              mensajeError={erroresUsuario.contrasena}
              disabled={enviando}
            />
          </div>
          <div className="sm:col-span-12">
            <CampoPin
              etiqueta="PIN (opcional)"
              valor={usuarioNuevo.pin ?? ''}
              mostrarTeclado={false}
              mensajeError={erroresUsuario.pin}
              deshabilitado={enviando}
              onCambio={(v) => setUsuarioNuevo((p) => ({ ...p, pin: v || undefined }))}
            />
          </div>
        </form>
      </Dialogo>

      {/* Diálogo estrecho: Cambiar PIN */}
      <Dialogo
        abierto={dialogoPin !== null}
        titulo={dialogoPin ? `Cambiar PIN · ${dialogoPin.nombre}` : 'Cambiar PIN'}
        mensaje="El nuevo PIN reemplaza al anterior en esta sucursal."
        onCerrar={() => setDialogoPin(null)}
        acciones={
          <>
            <Boton variante="fantasma" onClick={() => setDialogoPin(null)}>
              Cancelar
            </Boton>
            <Boton type="submit" form={ID_PIN} variante="primario" disabled={enviando} aria-busy={enviando}>
              Guardar PIN
            </Boton>
          </>
        }
      >
        <form id={ID_PIN} className="flex flex-col gap-2.5" onSubmit={(e) => void guardarPinHandler(e)}>
          <CampoPin
            etiqueta="Nuevo PIN"
            valor={pinNuevo}
            mostrarTeclado={false}
            mensajeError={errorPin || undefined}
            deshabilitado={enviando}
            onCambio={(v) => {
              setPinNuevo(v);
              setErrorPin('');
            }}
          />
        </form>
      </Dialogo>

      {/* Diálogo compacto: Nuevo rol */}
      <Dialogo
        abierto={dialogoRolNuevo}
        amplio
        titulo="Nuevo rol"
        mensaje="Crea el rol y luego marca sus permisos en la matriz."
        onCerrar={() => setDialogoRolNuevo(false)}
        acciones={
          <>
            <Boton variante="fantasma" onClick={() => setDialogoRolNuevo(false)}>
              Cancelar
            </Boton>
            <Boton type="submit" form={ID_ROL} variante="primario" disabled={enviando} aria-busy={enviando}>
              Crear rol
            </Boton>
          </>
        }
      >
        <form id={ID_ROL} className="grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-12 [&>*]:min-w-0" onSubmit={(e) => void crearRolHandler(e)}>
          <div className="sm:col-span-5">
            <CampoTexto
              etiqueta="Nombre del rol"
              valor={rolNuevo.nombre}
              onCambio={(v) => setRolNuevo((p) => ({ ...p, nombre: v }))}
              mensajeError={erroresRol.nombre}
              disabled={enviando}
            />
          </div>
          <div className="sm:col-span-7">
            <CampoTexto
              etiqueta="Descripción (opcional)"
              variante="textoLibre"
              valor={rolNuevo.descripcion ?? ''}
              onCambio={(v) => setRolNuevo((p) => ({ ...p, descripcion: v.trim() ? v : null }))}
              mensajeError={erroresRol.descripcion}
              disabled={enviando}
            />
          </div>
        </form>
      </Dialogo>
    </MarcoAjustes>
  );
}
