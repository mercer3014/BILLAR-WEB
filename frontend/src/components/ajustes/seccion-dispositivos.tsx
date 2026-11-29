'use client';

import { useState } from 'react';
import { nombreCosaSchema } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { CLASE_CONTROL_COMPACTO } from '@/components/ui/campo';
import { CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar, confirmar } from '@/components/ui/dialogo';
import { CLAVE_DISPOSITIVOS, useDispositivosAdmin, useInvalidarAjustes } from '@/hooks/use-ajustes';
import { registrarDispositivo, revocarDispositivo, type TipoDispositivoApi } from '@/services/dispositivos.service';
import { formatoFechaHoraCorta } from '@/utils/fecha';
import { EstadoCarga, EstadoError, MarcoAjustes } from './estado-carga';

const ID_REGISTRO = 'form-dispositivo';

const TIPOS: TipoDispositivoApi[] = ['CAJA', 'TABLET', 'TELEFONO', 'PANTALLA', 'OTRO'];

export function SeccionDispositivos() {
  const consulta = useDispositivosAdmin(true);
  const invalidar = useInvalidarAjustes();
  const [dialogo, setDialogo] = useState(false);
  const [nombre, setNombre] = useState('');
  const [tipo, setTipo] = useState<TipoDispositivoApi>('TABLET');
  const [enviando, setEnviando] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});

  const revocar = async (id: string, etiqueta: string) => {
    const ok = await confirmar({
      titulo: 'Revocar dispositivo',
      mensaje: `«${etiqueta}» dejará de poder ingresar con PIN en esta sucursal.`,
      confirmarTexto: 'Revocar',
    });
    if (!ok) return;
    try {
      await revocarDispositivo(id);
      invalidar([CLAVE_DISPOSITIVOS]);
    } catch (err) {
      await avisar({
        titulo: 'No se revocó',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    }
  };

  const registrar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    const parsed = nombreCosaSchema.safeParse(nombre);
    if (!parsed.success) {
      const mapa: Record<string, string> = {};
      for (const issue of parsed.error.issues) mapa[String(issue.path[0] ?? 'nombre')] = issue.message;
      setErrores(mapa);
      return;
    }
    setErrores({});
    setEnviando(true);
    try {
      await registrarDispositivo({ nombre: parsed.data, tipo });
      setDialogo(false);
      setNombre('');
      invalidar([CLAVE_DISPOSITIVOS]);
      await avisar({
        titulo: 'Dispositivo registrado',
        mensaje: 'El equipo ya puede usarse para el ingreso con PIN.',
      });
    } catch (err) {
      await avisar({
        titulo: 'No se registró',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    } finally {
      setEnviando(false);
    }
  };

  if (consulta.isLoading) return <EstadoCarga />;
  if (consulta.error) {
    return <EstadoError mensaje={consulta.error.message} onReintentar={() => void consulta.refetch()} />;
  }

  const lista = consulta.data ?? [];

  return (
    <MarcoAjustes
      titulo="Dispositivos"
      descripcion="Equipos autorizados para ingreso con PIN en la sucursal actual."
    >
      <section className="max-w-[54rem] border border-[var(--linf)] bg-[var(--sup)]" aria-label="Listado de dispositivos">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--lin)] px-3.5 py-2">
          <h3 className="etiqueta text-[var(--sec)]">Equipos registrados ({lista.length})</h3>
          <Boton variante="primario" className="!px-3.5" onClick={() => setDialogo(true)}>
            Registrar dispositivo
          </Boton>
        </header>
        <ul className="divide-y divide-[var(--lin)]">
          {lista.map((d) => (
            <li key={d.id} className="flex min-h-[48px] flex-wrap items-center justify-between gap-2 px-3.5 py-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-[var(--txt)]">{d.nombre}</p>
                  <span
                    className="border px-1.5 py-0.5 text-[10px] font-bold tracking-[0.06em] uppercase"
                    style={{
                      borderColor: d.estado === 'ACTIVO' ? 'var(--libre)' : 'var(--linf)',
                      color: d.estado === 'ACTIVO' ? 'var(--libre)' : 'var(--sec)',
                    }}
                  >
                    {d.estado === 'ACTIVO' ? 'Activo' : 'Revocado'}
                  </span>
                </div>
                <p className="text-xs text-[var(--sec)]">
                  {d.tipo}
                  {d.ultimoUsoEn ? ` · Último uso ${formatoFechaHoraCorta(d.ultimoUsoEn)}` : ''}
                </p>
              </div>
              {d.estado === 'ACTIVO' ? (
                <Boton
                  variante="secundario"
                  className="!px-3"
                  onClick={() => void revocar(d.id, d.nombre)}
                  aria-label={`Revocar ${d.nombre}`}
                >
                  Revocar
                </Boton>
              ) : null}
            </li>
          ))}
          {lista.length === 0 ? (
            <li className="px-3.5 py-5 text-center text-sm text-[var(--sec)]">No hay dispositivos registrados.</li>
          ) : null}
        </ul>
      </section>

      <Dialogo
        abierto={dialogo}
        titulo="Registrar dispositivo"
        mensaje="Asigna un nombre reconocible (por ejemplo, la tablet de caja)."
        onCerrar={() => setDialogo(false)}
        acciones={
          <>
            <Boton variante="fantasma" onClick={() => setDialogo(false)}>
              Cancelar
            </Boton>
            <Boton type="submit" form={ID_REGISTRO} variante="primario" disabled={enviando} aria-busy={enviando}>
              Registrar
            </Boton>
          </>
        }
      >
        <form id={ID_REGISTRO} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12" onSubmit={(e) => void registrar(e)}>
          <div className="sm:col-span-7">
            <CampoTexto
              etiqueta="Nombre"
              valor={nombre}
              onCambio={(v) => {
                setNombre(v);
                setErrores((p) => {
                  const resto = { ...p };
                  delete resto.nombre;
                  return resto;
                });
              }}
              mensajeError={errores.nombre}
              disabled={enviando}
            />
          </div>
          <label className="flex flex-col gap-0.5 text-sm sm:col-span-5">
            <span className="etiqueta texto-secundario text-[10px] leading-tight">Tipo</span>
            <select
              className={CLASE_CONTROL_COMPACTO}
              value={tipo}
              onChange={(e) => setTipo(e.target.value as TipoDispositivoApi)}
            >
              {TIPOS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
        </form>
      </Dialogo>
    </MarcoAjustes>
  );
}