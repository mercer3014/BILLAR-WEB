'use client';

import Image from 'next/image';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Boton } from '@/components/ui/boton';
import { CampoClave, CampoCorreo } from '@/components/ui/campos';
import { avisar } from '@/components/ui/dialogo';
import { InterruptorTema } from '@/components/theme/interruptor-tema';
import { ingresar } from '@/services/auth.service';
import { ErrorApiCliente } from '@/services/api';
import { textoPoliticaBloqueo } from '@/utils/texto-bloqueo';
import { MarcaElJunte, NombreNegocio } from '@/components/ui/marca-el-junte';

export function PantallaIngreso() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [enviando, setEnviando] = useState(false);

  const entrarConCorreo = async () => {
    if (!correo.trim() || !clave) {
      await avisar({ titulo: 'Datos incompletos', mensaje: 'Ingresa tu correo y tu contraseña.' });
      return;
    }
    setEnviando(true);
    try {
      await ingresar({ correo: correo.trim(), contrasena: clave });
      await queryClient.invalidateQueries({ queryKey: ['auth'] });
      router.replace('/sucursales');
    } catch (err) {
      setClave('');
      const mensaje =
        err instanceof ErrorApiCliente || err instanceof Error ? err.message : 'No se pudo ingresar. Intenta de nuevo.';
      await avisar({ titulo: 'Ingreso rechazado', mensaje });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-[#0b1118] text-white">
      {/* Fondo: la foto del salón a pantalla completa */}
      <Image
        src="/demo/fondos/ingreso-mesa.webp"
        alt=""
        fill
        priority
        sizes="100vw"
        className="-z-20 object-cover object-[50%_55%]"
      />
      <div
        className="pointer-events-none absolute inset-0 -z-10 bg-[rgba(5,9,14,0.58)]"
        aria-hidden
      />

      <header className="flex items-center justify-between gap-3 px-4 py-3 sm:px-8 sm:py-5">
        <div className="flex items-center gap-3">
          <MarcaElJunte tamano="lg" sinSesion />
          <div className="flex flex-col leading-none">
            <span className="text-lg font-extrabold tracking-[0.18em]">TACO</span>
            <NombreNegocio sinSesion className="mt-1 text-sm text-white/75" />
          </div>
        </div>
        <span className="rounded-full bg-[var(--sup)] shadow-[0_4px_16px_rgba(0,0,0,0.35)]">
          <InterruptorTema />
        </span>
      </header>

      <div className="flex w-full flex-1 items-center justify-center px-4 pb-8 sm:px-8">
        <main className="w-full max-w-sm">
          <div className="flex flex-col gap-4 rounded-lg border border-white/15 bg-[color-mix(in_srgb,var(--sup)_70%,transparent)] p-6 text-[var(--txt)] shadow-[0_24px_64px_rgba(0,0,0,0.45)] backdrop-blur-xl backdrop-saturate-150 ">
            <header className="flex flex-col gap-1">
              <h1 className="text-lg font-semibold">Bienvenido</h1>
              <p className="text-sm text-[var(--sec)]">Ingresa con tu correo y contraseña.</p>
            </header>

            <FormularioCorreo
              correo={correo}
              clave={clave}
              onCorreo={setCorreo}
              onClave={setClave}
              enviando={enviando}
              onEntrar={() => void entrarConCorreo()}
            />
          </div>
        </main>
      </div>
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
      className="flex flex-col gap-4"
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
      <Boton type="submit" variante="primario" className="mt-1 w-full" disabled={enviando} aria-busy={enviando}>
        {enviando ? 'Verificando…' : 'Iniciar sesión'}
      </Boton>
      <p className="text-center text-xs leading-snug text-[var(--sec)]">{textoPoliticaBloqueo()}</p>
    </form>
  );
}

