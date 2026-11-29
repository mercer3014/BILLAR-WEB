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
import { ingresar, ingresarPin, usuariosPin } from '@/services/auth.service';
import { useReloj } from '@/hooks/use-reloj';
import { formatoFechaHoraCorta } from '@/utils/fecha';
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

  const [modo, setModo] = useState<ModoIngreso | null>(null);
  const modoEfectivo: ModoIngreso = useMemo(() => {
    if (modo) return modo;
    if (usuariosQuery.isPending) return 'pin';
    if (usuariosQuery.isSuccess && usuariosPinLista.length > 0) return 'pin';
    return 'correo';
  }, [modo, usuariosPinLista.length, usuariosQuery.isPending, usuariosQuery.isSuccess]);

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
      err instanceof ErrorApiCliente
        ? err.message
        : err instanceof Error
          ? err.message
          : 'No se pudo ingresar. Intenta de nuevo.';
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
      await manejarError(err);
    } finally {
      setEnviando(false);
    }
  };

  const entrarConCorreo = async () => {
    if (!correo.trim() || !clave) {
      await avisar({ titulo: 'Datos incompletos', mensaje: 'Ingresa correo y contraseña.' });
      return;
    }
    setEnviando(true);
    try {
      await ingresar({ correo: correo.trim(), contrasena: clave });
      await queryClient.invalidateQueries({ queryKey: ['auth'] });
      router.replace('/salon');
    } catch (err) {
      await manejarError(err);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="relative flex min-h-dvh flex-col bg-[var(--bg)] lg:flex-row">
      <div
        className="relative hidden flex-1 flex-col justify-between overflow-hidden p-10 lg:flex lg:p-14"
        style={{ backgroundColor: '#1a2838' }}
        aria-hidden
      >
        <Image
          src="/demo/fondos/ingreso.webp"
          alt=""
          fill
          priority
          sizes="(max-width: 1024px) 0px, 55vw"
          className="object-cover"
        />
        <div className="pointer-events-none absolute inset-0 bg-[rgba(0,0,0,0.58)]" aria-hidden />
        <div className="relative z-[1] flex items-center gap-3">
          <Insignia numero="8" color="#0b0b0b" tamano="lg" />
          <span className="titulo-lg text-white">TACO</span>
          <span className="text-lg text-white/85">· El Junte</span>
        </div>
        <div className="relative z-[1] flex flex-col gap-4">
          <span className="etiqueta texto-acento">Operación en vivo</span>
          <h1 className="titulo-xl text-white">
            Cada mesa.
            <br />
            Cada minuto.
          </h1>
          <p className="text-lg text-white/85">El reloj no se detiene.</p>
        </div>
      </div>

      <section className="flex w-full flex-col gap-6 border-[var(--linf)] bg-[var(--sup)] p-6 sm:p-10 lg:w-[min(700px,48%)] lg:shrink-0 lg:border-l lg:px-12 lg:py-11">
        <div className="flex flex-col gap-1">
          <span className="etiqueta texto-secundario">{fecha}</span>
          <h1 className="titulo-lg">¿Quién abre la caja?</h1>
        </div>

        {usuariosQuery.isPending ? (
          <p className="text-sm text-[var(--sec)]">Comprobando este equipo…</p>
        ) : null}

        {equipoSinRegistrar && modoEfectivo === 'correo' ? (
          <p className="text-sm text-[var(--sec)]">
            Este equipo no está registrado para ingresar con PIN.
          </p>
        ) : null}

        {modoEfectivo === 'pin' && usuariosPinLista.length > 0 ? (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5" role="group" aria-label="Elegir usuario">
              {usuariosPinLista.map((u) => (
                <TarjetaUsuarioPin
                  key={u.usuarioSucursalId}
                  usuario={u}
                  activo={usuarioSucursalActivo === u.usuarioSucursalId}
                  onElegir={() => elegirUsuario(u.usuarioSucursalId)}
                />
              ))}
            </div>

            <CampoPin valor={pin} onCambio={setPin} deshabilitado={enviando} />
            <p className="text-sm leading-snug text-[var(--sec)]">{textoPoliticaBloqueo()}</p>
            <Boton variante="primario" altoExtra className="w-full sm:w-auto" disabled={enviando} onClick={() => void entrarConPin()}>
              <Icono nombre="candado" tamano={20} className="text-[var(--bg)]" />
              Entrar
            </Boton>
          </>
        ) : null}

        {modoEfectivo === 'correo' ? (
          <FormularioCorreo
            correo={correo}
            clave={clave}
            onCorreo={setCorreo}
            onClave={setClave}
            enviando={enviando}
            onEntrar={() => void entrarConCorreo()}
          />
        ) : null}

        <p className="text-sm">
          {modoEfectivo === 'pin' ? (
            <button
              type="button"
              className="font-semibold text-[var(--txt)] underline-offset-2 hover:underline"
              onClick={() => setModo('correo')}
            >
              Ingresar con correo y contraseña
            </button>
          ) : usuariosPinLista.length > 0 && !equipoSinRegistrar ? (
            <button
              type="button"
              className="font-semibold text-[var(--txt)] underline-offset-2 hover:underline"
              onClick={() => setModo('pin')}
            >
              Ingresar con PIN
            </button>
          ) : equipoSinRegistrar ? (
            <button
              type="button"
              className="font-semibold text-[var(--txt)] underline-offset-2 hover:underline"
              onClick={() => setModo('pin')}
            >
              Reintentar PIN en este equipo
            </button>
          ) : null}
        </p>
      </section>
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
    <div className="flex max-w-md flex-col gap-4">
      <CampoCorreo etiqueta="Correo" valor={correo} onCambio={onCorreo} />
      <CampoClave etiqueta="Contraseña" valor={clave} onCambio={onClave} />
      <Boton variante="primario" altoExtra disabled={enviando} onClick={onEntrar}>
        <Icono nombre="candado" tamano={20} className="text-[var(--bg)]" />
        Entrar
      </Boton>
    </div>
  );
}