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
import { ErrorApiCliente } from '@/services/api';
import { textoPoliticaBloqueo } from '@/utils/texto-bloqueo';

type ModoIngreso = 'pin' | 'correo';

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
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-[#0b1118] text-white">
      {/* Fondo: la foto del salón a pantalla completa */}
      <Image
        src="/demo/fondos/ingreso.webp"
        alt=""
        fill
        priority
        sizes="100vw"
        className="-z-20 object-cover object-[30%_35%]"
      />
      <div
        className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(5,9,14,0.55)_0%,rgba(5,9,14,0.85)_100%)] lg:bg-[linear-gradient(90deg,rgba(5,9,14,0.35)_0%,rgba(5,9,14,0.6)_45%,rgba(5,9,14,0.92)_100%)]"
        aria-hidden
      />

      <header className="flex items-center justify-between gap-4 px-5 py-4 sm:px-10 sm:py-6">
        <div className="flex items-center gap-3">
          <Insignia numero="8" color="#0b0b0b" tamano="lg" />
          <div className="flex flex-col leading-none">
            <span className="text-lg font-extrabold tracking-wide">TACO</span>
            <span className="mt-1 text-sm text-white/75">Billar El Junte</span>
          </div>
        </div>
        <span className="rounded-full bg-[var(--sup)] shadow-[0_4px_16px_rgba(0,0,0,0.35)]">
          <InterruptorTema />
        </span>
      </header>

      <div className="mx-auto grid w-full max-w-[1280px] flex-1 items-center gap-10 px-5 pb-8 sm:px-10 lg:grid-cols-[1fr_440px] lg:gap-16">
        <section className="hidden flex-col gap-4 lg:flex" aria-hidden>
          <h2 className="titulo-xl max-w-[12ch] text-white">Cada mesa. Cada minuto.</h2>
          <p className="max-w-md text-base leading-relaxed text-white/75">
            Tiempo al minuto, cuentas en vivo y caja cuadrada al cierre.
          </p>
        </section>

        <main className="w-full justify-self-center sm:max-w-[440px] lg:justify-self-end">
          <div className="flex flex-col gap-6 rounded-[var(--radio-dialogo)] border border-[var(--linf)] bg-[var(--sup)] p-6 text-[var(--txt)] shadow-[0_24px_64px_rgba(0,0,0,0.45)] sm:p-8">
            <header className="flex flex-col gap-1.5">
              <h1 className="titulo-lg">{modoEfectivo === 'pin' ? '¿Quién abre la caja?' : 'Bienvenido'}</h1>
              <p className="text-sm text-[var(--sec)]">
                {modoEfectivo === 'pin' ? 'Elige tu nombre y marca tu PIN.' : 'Ingresa con tu correo y contraseña.'}
              </p>
            </header>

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
              />
            )}

            <SelectorModo modo={modoEfectivo} onModo={setModo} />
          </div>
        </main>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 px-5 pb-5 text-xs text-white/60 sm:px-10">
        <span>TACO · Gestión de billares</span>
        <span className="inline-flex items-center gap-1.5">
          <Icono nombre="candado" tamano={14} />
          Conexión protegida
        </span>
      </footer>
    </div>
  );
}

function SelectorModo({ modo, onModo }: { modo: ModoIngreso; onModo: (m: ModoIngreso) => void }) {
  const otro: ModoIngreso = modo === 'pin' ? 'correo' : 'pin';
  return (
    <div className="flex items-center gap-3 border-t border-[var(--lin)] pt-5">
      <span className="text-sm text-[var(--sec)]">{otro === 'pin' ? '¿Eres cajero?' : '¿Tienes cuenta con correo?'}</span>
      <button
        type="button"
        onClick={() => onModo(otro)}
        className="ml-auto inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[var(--radio-chico)] border border-[var(--linf)] px-3 text-sm font-semibold transition-colors hover:bg-[var(--ele)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--pano)]"
      >
        <Icono nombre={otro === 'pin' ? 'teclado' : 'correo'} tamano={16} />
        {otro === 'pin' ? 'Entrar con PIN' : 'Entrar con correo'}
      </button>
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
      <Boton type="submit" variante="primario" altoExtra className="mt-1 w-full" disabled={enviando} aria-busy={enviando}>
        {enviando ? 'Verificando…' : 'Iniciar sesión'}
      </Boton>
      <p className="text-center text-xs leading-snug text-[var(--sec)]">{textoPoliticaBloqueo()}</p>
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
}) {
  if (cargando) {
    return <p className="text-sm text-[var(--sec)]">Comprobando este equipo…</p>;
  }

  if (usuarios.length === 0) {
    return (
      <div className="flex flex-col gap-4 rounded-[var(--radio-chico)] border border-[var(--linf)] bg-[var(--bg)] p-4">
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
      <Boton variante="primario" altoExtra className="w-full" disabled={enviando} aria-busy={enviando} onClick={onEntrar}>
        {enviando ? 'Verificando…' : 'Abrir caja'}
      </Boton>
      <p className="text-center text-xs leading-snug text-[var(--sec)]">{textoPoliticaBloqueo('PIN')}</p>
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
