'use client';

import Image from 'next/image';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useState } from 'react';
import type { UsuarioPinDisponible } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { Icono } from '@/components/ui/icono';
import { Insignia } from '@/components/ui/insignia';
import { CampoClave, CampoCorreo, CampoPin } from '@/components/ui/campos';
import { avisar } from '@/components/ui/dialogo';
import { InterruptorTema } from '@/components/theme/interruptor-tema';
import { ingresar, ingresarPin, usuariosPin } from '@/services/auth.service';
import { useReloj } from '@/hooks/use-reloj';
import { formatoFechaHoraCorta } from '@/utils/fecha';
import { ErrorApiCliente } from '@/services/api';
import { textoPoliticaBloqueo } from '@/utils/texto-bloqueo';

type ModoIngreso = 'pin' | 'correo';

/** Lo que el sistema controla, mostrado como marcador del salón (no son datos inventados). */
const MARCADOR = [
  { valor: '1 min', texto: 'Tiempo cobrado al minuto' },
  { valor: 'En vivo', texto: 'Mesas y cuentas sin recargar' },
  { valor: 'Z', texto: 'Arqueo y cierre de caja' },
] as const;

export function PantallaIngreso() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const usuariosQuery = useQuery({
    queryKey: ['auth', 'usuarios-pin'],
    queryFn: usuariosPin,
    retry: false,
  });

  const equipoSinRegistrar =
    usuariosQuery.isError &&
    usuariosQuery.error instanceof ErrorApiCliente &&
    usuariosQuery.error.codigo === 'DISPOSITIVO_NO_REGISTRADO';

  const usuariosPinLista = useMemo(
    () => (usuariosQuery.isSuccess ? usuariosQuery.data : []),
    [usuariosQuery.isSuccess, usuariosQuery.data],
  );
  const hayPin = usuariosPinLista.length > 0;

  const [modo, setModo] = useState<ModoIngreso | null>(null);
  const modoEfectivo: ModoIngreso = modo ?? (hayPin ? 'pin' : 'correo');

  const [usuarioSucursalId, setUsuarioSucursalId] = useState<string>('');
  const [pin, setPin] = useState('');
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [enviando, setEnviando] = useState(false);

  const usuarioSucursalActivo = usuarioSucursalId || usuariosPinLista[0]?.usuarioSucursalId || '';

  const elegirUsuario = useCallback((id: string) => {
    setUsuarioSucursalId(id);
    setPin('');
  }, []);

  const fecha = useReloj(formatoFechaHoraCorta);

  const manejarError = async (err: unknown) => {
    const mensaje =
      err instanceof ErrorApiCliente || err instanceof Error ? err.message : 'No se pudo ingresar. Intenta de nuevo.';
    await avisar({ titulo: 'Ingreso rechazado', mensaje });
  };

  const entrarConPin = async () => {
    const id = usuarioSucursalActivo;
    if (!id) {
      await avisar({ titulo: 'Usuario', mensaje: 'Elige quién abre la caja.' });
      return;
    }
    if (pin.length < 4) {
      await avisar({ titulo: 'PIN', mensaje: 'El PIN debe tener al menos 4 dígitos.' });
      return;
    }
    setEnviando(true);
    try {
      await ingresarPin({ usuarioSucursalId: id, pin });
      await queryClient.invalidateQueries({ queryKey: ['auth'] });
      router.replace('/salon');
    } catch (err) {
      setPin('');
      await manejarError(err);
    } finally {
      setEnviando(false);
    }
  };

  const entrarConCorreo = async () => {
    if (!correo.trim() || !clave) {
      await avisar({ titulo: 'Datos incompletos', mensaje: 'Ingresa tu correo y tu contraseña.' });
      return;
    }
    setEnviando(true);
    try {
      await ingresar({ correo: correo.trim(), contrasena: clave });
      await queryClient.invalidateQueries({ queryKey: ['auth'] });
      router.replace('/salon');
    } catch (err) {
      setClave('');
      await manejarError(err);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg)] lg:flex-row">
      {/* ---- Escena: foto del salón (banda arriba en teléfono, columna en escritorio) */}
      <aside
        className="relative flex h-44 shrink-0 flex-col justify-between overflow-hidden p-5 sm:h-56 sm:p-8 lg:h-auto lg:flex-1 lg:p-14"
        style={{ backgroundColor: '#13202c' }}
      >
        <Image
          src="/demo/fondos/ingreso.webp"
          alt=""
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 55vw"
          className="object-cover object-[50%_35%]"
        />
        <div className="pointer-events-none absolute inset-0 bg-[rgba(0,0,0,0.55)]" aria-hidden />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-[rgba(0,0,0,0.35)] lg:h-1/2" aria-hidden />

        <div className="relative z-[1] flex items-center gap-3">
          <Insignia numero="8" color="#0b0b0b" tamano="lg" />
          <div className="flex flex-col leading-none">
            <span className="titulo-lg text-white">TACO</span>
            <span className="mt-1 text-sm text-white/80">Billar El Junte</span>
          </div>
        </div>

        <div className="relative z-[1] hidden flex-col gap-8 lg:flex">
          <div className="flex flex-col gap-3">
            <span className="etiqueta text-[var(--sobre-foto)]">Operación en vivo</span>
            <h2 className="titulo-xl text-white">
              Cada mesa.
              <br />
              Cada minuto.
            </h2>
          </div>
          <dl className="grid max-w-xl grid-cols-3 border-t border-white/25">
            {MARCADOR.map((m, i) => (
              <div key={m.texto} className={['flex flex-col gap-1 pt-4', i > 0 ? 'border-l border-white/25 pl-4' : 'pr-4'].join(' ')}>
                <dt className="order-2 text-sm leading-snug text-white/75">{m.texto}</dt>
                <dd className="cifras-lg order-1 text-white">{m.valor}</dd>
              </div>
            ))}
          </dl>
        </div>

        <p className="relative z-[1] text-sm text-white/85 lg:hidden">Cada mesa. Cada minuto.</p>
      </aside>

      {/* ---- Acceso */}
      <main className="flex w-full flex-1 flex-col bg-[var(--sup)] lg:w-[min(620px,46%)] lg:flex-none lg:border-l lg:border-[var(--linf)]">
        <div className="flex items-center justify-between gap-4 border-b border-[var(--lin)] px-5 py-3 sm:px-10">
          <span className="etiqueta texto-secundario" suppressHydrationWarning>
            {fecha}
          </span>
          <InterruptorTema />
        </div>

        <div className="flex flex-1 items-start justify-center px-5 py-8 sm:px-10 sm:py-12 lg:items-center">
          <div className="flex w-full max-w-[440px] flex-col gap-7">
            <header className="flex flex-col gap-2">
              <span className="etiqueta texto-acento">Acceso al sistema</span>
              <h1 className="titulo-lg">{modoEfectivo === 'pin' ? '¿Quién abre la caja?' : 'Iniciar sesión'}</h1>
              <p className="text-sm leading-relaxed text-[var(--sec)]">
                {modoEfectivo === 'pin'
                  ? 'Elige tu nombre y marca tu PIN de caja.'
                  : 'Entra con el correo y la contraseña de tu cuenta.'}
              </p>
            </header>

            <SelectorModo
              modo={modoEfectivo}
              onModo={setModo}
            />

            {modoEfectivo === 'correo' ? (
              <FormularioCorreo
                correo={correo}
                clave={clave}
                onCorreo={setCorreo}
                onClave={setClave}
                enviando={enviando}
                onEntrar={() => void entrarConCorreo()}
              />
            ) : (
              <PanelPin
                cargando={usuariosQuery.isPending}
                equipoSinRegistrar={equipoSinRegistrar}
                usuarios={usuariosPinLista}
                activo={usuarioSucursalActivo}
                onElegir={elegirUsuario}
                pin={pin}
                onPin={setPin}
                enviando={enviando}
                onEntrar={() => void entrarConPin()}
                onUsarCorreo={() => setModo('correo')}
              />
            )}
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--lin)] px-5 py-4 text-xs text-[var(--sec)] sm:px-10">
          <span>TACO · Sistema de gestión de billares</span>
          <span>Conexión protegida</span>
        </footer>
      </main>
    </div>
  );
}

function SelectorModo({ modo, onModo }: { modo: ModoIngreso; onModo: (m: ModoIngreso) => void }) {
  const opciones: { id: ModoIngreso; texto: string; icono: 'correo' | 'teclado' }[] = [
    { id: 'correo', texto: 'Correo', icono: 'correo' },
    { id: 'pin', texto: 'PIN de caja', icono: 'teclado' },
  ];
  return (
    <div className="grid grid-cols-2 border border-[var(--linf)] bg-[var(--bg)] p-1" role="group" aria-label="Forma de ingreso">
      {opciones.map((o) => {
        const activo = modo === o.id;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={activo}
            onClick={() => onModo(o.id)}
            className={[
              'flex min-h-[44px] items-center justify-center gap-2 text-sm font-semibold',
              'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--pano)]',
              activo ? 'bg-[var(--ele)] text-[var(--txt)] shadow-[inset_0_-2px_0_var(--neon)]' : 'text-[var(--sec)] hover:text-[var(--txt)]',
            ].join(' ')}
          >
            <Icono nombre={o.icono} tamano={18} />
            {o.texto}
          </button>
        );
      })}
    </div>
  );
}

function FormularioCorreo({
  correo,
  clave,
  onCorreo,
  onClave,
  enviando,
  onEntrar,
}: {
  correo: string;
  clave: string;
  onCorreo: (v: string) => void;
  onClave: (v: string) => void;
  enviando: boolean;
  onEntrar: () => void;
}) {
  return (
    // Formulario real: Enter envía, y los gestores de contraseñas lo reconocen
    <form
      className="flex flex-col gap-5"
      noValidate
      aria-label="Iniciar sesión con correo"
      onSubmit={(e) => {
        e.preventDefault();
        if (!enviando) onEntrar();
      }}
    >
      <CampoCorreo
        etiqueta="Correo"
        autoComplete="username"
        valor={correo}
        onCambio={onCorreo}
        conIcono
        disabled={enviando}
      />
      <CampoClave etiqueta="Contraseña" valor={clave} onCambio={onClave} conIcono disabled={enviando} />
      <p className="text-sm leading-snug text-[var(--sec)]">{textoPoliticaBloqueo()}</p>
      <Boton type="submit" variante="primario" altoExtra className="w-full" disabled={enviando} aria-busy={enviando}>
        <Icono nombre="candado" tamano={20} />
        {enviando ? 'Verificando…' : 'Iniciar sesión'}
      </Boton>
    </form>
  );
}

function PanelPin({
  cargando,
  equipoSinRegistrar,
  usuarios,
  activo,
  onElegir,
  pin,
  onPin,
  enviando,
  onEntrar,
  onUsarCorreo,
}: {
  cargando: boolean;
  equipoSinRegistrar: boolean;
  usuarios: UsuarioPinDisponible[];
  activo: string;
  onElegir: (id: string) => void;
  pin: string;
  onPin: (v: string) => void;
  enviando: boolean;
  onEntrar: () => void;
  onUsarCorreo: () => void;
}) {
  if (cargando) {
    return <p className="text-sm text-[var(--sec)]">Comprobando este equipo…</p>;
  }

  if (usuarios.length === 0) {
    return (
      <div className="flex flex-col gap-4 border border-[var(--linf)] bg-[var(--bg)] p-5">
        <div className="flex items-start gap-3">
          <Icono nombre="teclado" tamano={22} className="mt-0.5 text-[var(--sec)]" />
          <div className="flex flex-col gap-1">
            <p className="font-semibold">
              {equipoSinRegistrar ? 'Este equipo no está habilitado para PIN' : 'No hay cajeros con PIN'}
            </p>
            <p className="text-sm leading-relaxed text-[var(--sec)]">
              {equipoSinRegistrar
                ? 'El ingreso con PIN solo funciona en las tablets o cajas que el dueño registró para la sucursal. Ingresa con tu correo o pide al dueño que registre este equipo.'
                : 'Pide al dueño o encargado que asigne un PIN a los cajeros de esta sucursal.'}
            </p>
          </div>
        </div>
        <Boton variante="secundario" onClick={onUsarCorreo}>
          <Icono nombre="correo" tamano={18} />
          Ingresar con correo
        </Boton>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label="Elegir usuario">
        {usuarios.map((u) => (
          <TarjetaUsuarioPin key={u.usuarioSucursalId} usuario={u} activo={activo === u.usuarioSucursalId} onElegir={() => onElegir(u.usuarioSucursalId)} />
        ))}
      </div>
      <CampoPin valor={pin} onCambio={onPin} deshabilitado={enviando} onConfirmar={onEntrar} />
      <p className="text-sm leading-snug text-[var(--sec)]">{textoPoliticaBloqueo('PIN')}</p>
      <Boton variante="primario" altoExtra className="w-full" disabled={enviando} aria-busy={enviando} onClick={onEntrar}>
        <Icono nombre="candado" tamano={20} />
        {enviando ? 'Verificando…' : 'Abrir caja'}
      </Boton>
    </div>
  );
}

function TarjetaUsuarioPin({
  usuario,
  activo,
  onElegir,
}: {
  usuario: UsuarioPinDisponible;
  activo: boolean;
  onElegir: () => void;
}) {
  return (
    <button
      type="button"
      className={[
        'flex min-h-[44px] flex-col items-center gap-2 px-2 py-3',
        'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--pano)]',
        activo ? 'border-2 border-[var(--txt)] bg-[var(--ele)]' : 'border border-[var(--lin)] bg-[var(--bg)]',
      ].join(' ')}
      onClick={onElegir}
      aria-pressed={activo}
    >
      <Insignia numero={usuario.iniciales} color={usuario.color} tamano="lg" />
      <span className="text-sm font-semibold">{usuario.nombre}</span>
      <span className="text-xs text-[var(--sec)]">{usuario.rol}</span>
    </button>
  );
}
