'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { contrasenaSchema, type UsuarioActual } from '@taco/shared';
import { InterruptorTema } from '@/components/theme/interruptor-tema';
import { Boton } from '@/components/ui/boton';
import { CamposCompactos } from '@/components/ui/campo';
import { CampoClave } from '@/components/ui/campos';
import { avisar, confirmarCerrarSesion } from '@/components/ui/dialogo';
import { cambiarClave, salir, yo } from '@/services/auth.service';

type Errores = { actual?: string; nueva?: string; repetida?: string };

/** Cambio de contraseña: obligatorio en el primer ingreso o voluntario desde el menú. */
export function PantallaCambiarClave() {
  const router = useRouter();
  const consulta = useQuery({ queryKey: ['auth', 'yo'], queryFn: yo, retry: false });

  useEffect(() => {
    if (consulta.isError) router.replace('/ingreso');
  }, [consulta.isError, router]);

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg)]">
      <header className="flex min-w-0 items-center justify-between gap-3 border-b border-[var(--lin)] px-3 py-2.5 sm:px-4">
        <span className="titulo-md min-w-0 truncate">TACO</span>
        <InterruptorTema />
      </header>
      <main className="flex flex-1 items-start justify-center p-3 py-6 sm:items-center sm:p-4">
        {consulta.data ? (
          <Formulario sesion={consulta.data} />
        ) : (
          <p className="text-sm text-[var(--sec)]" aria-busy="true">
            Cargando sesión…
          </p>
        )}
      </main>
    </div>
  );
}

function Formulario({ sesion }: { sesion: UsuarioActual }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const obligatorio = sesion.usuario.debeCambiarClave;
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetida, setRepetida] = useState('');
  const [errores, setErrores] = useState<Errores>({});
  const [enviando, setEnviando] = useState(false);
  const enCurso = useRef(false);

  const cerrarSesion = async () => {
    if (!(await confirmarCerrarSesion())) return;
    try {
      await salir();
      queryClient.removeQueries({ queryKey: ['auth'] });
      router.replace('/ingreso');
    } catch (err) {
      await avisar({ titulo: 'No se pudo salir', mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.' });
    }
  };

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (enCurso.current) return;
    const nuevos: Errores = {};
    const regla = contrasenaSchema.safeParse(nueva);
    if (!actual) nuevos.actual = 'Escribe tu contraseña actual.';
    if (!regla.success) nuevos.nueva = regla.error.issues[0]?.message ?? 'Contraseña inválida.';
    else if (nueva === actual) nuevos.nueva = 'Tiene que ser distinta de la actual.';
    if (repetida !== nueva) nuevos.repetida = 'No coincide con la contraseña nueva.';
    setErrores(nuevos);
    if (nuevos.actual || nuevos.nueva || nuevos.repetida) return;

    enCurso.current = true;
    setEnviando(true);
    try {
      const usuario = await cambiarClave({ claveActual: actual, claveNueva: nueva });
      await avisar({
        titulo: 'Contraseña cambiada',
        mensaje: 'Usa la nueva desde ahora. Las sesiones abiertas en otros equipos se cerraron.',
      });
      queryClient.setQueryData(['auth', 'yo'], usuario);
      router.replace('/sucursales');
    } catch (err) {
      setActual('');
      await avisar({ titulo: 'No se cambió', mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.' });
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  };

  return (
    <div className="flex w-full min-w-0 max-w-[28rem] flex-col gap-3 rounded-lg border border-[var(--linf)] bg-[var(--sup)] p-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="titulo-md break-words">Cambiar contraseña</h1>
        <p className="break-words text-xs text-[var(--sec)]">
          {obligatorio
            ? 'Antes de continuar elige una contraseña propia.'
            : 'Al cambiarla se cierran tus sesiones en otros equipos.'}{' '}
          Mínimo 10 caracteres, con letras y números.
        </p>
      </div>

      {/* Formulario real: Enter envía, y los gestores de contraseñas lo reconocen */}
      <CamposCompactos>
        <form noValidate onSubmit={(e) => void enviar(e)} className="flex flex-col gap-2.5" aria-label="Cambiar contraseña">
          {/* Para que el gestor de contraseñas sepa de qué cuenta es */}
          <input type="text" name="username" autoComplete="username" value={sesion.usuario.correo ?? ''} readOnly hidden />
          <CampoClave
            etiqueta="Contraseña actual"
            valor={actual}
            onCambio={setActual}
            mensajeError={errores.actual}
            disabled={enviando}
          />
          <CampoClave
            etiqueta="Contraseña nueva"
            autoComplete="new-password"
            valor={nueva}
            onCambio={setNueva}
            mensajeError={errores.nueva}
            disabled={enviando}
          />
          <CampoClave
            etiqueta="Repite la contraseña nueva"
            autoComplete="new-password"
            valor={repetida}
            onCambio={setRepetida}
            mensajeError={errores.repetida}
            disabled={enviando}
          />
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2 pt-1">
            {obligatorio ? (
              <Boton variante="fantasma" onClick={() => void cerrarSesion()} disabled={enviando}>
                Salir
              </Boton>
            ) : (
              <Boton variante="fantasma" onClick={() => router.back()} disabled={enviando}>
                Volver
              </Boton>
            )}
            <Boton type="submit" variante="primario" disabled={enviando} aria-busy={enviando}>
              {enviando ? 'Guardando…' : 'Guardar contraseña'}
            </Boton>
          </div>
        </form>
      </CamposCompactos>
    </div>
  );
}
