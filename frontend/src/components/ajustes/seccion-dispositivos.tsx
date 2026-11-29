'use client';

import { useState } from 'react';
import { nombreCosaSchema } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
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
      <Boton variante="primario" onClick={() => setDialogo(true)}>
        Registrar dispositivo
      </Boton>
      <ul className="divide-y divide-[var(--lin)] border border-[var(--linf)] bg-[var(--sup)]">
        {lista.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div>
              <p className="font-semibold text-[var(--txt)]">{d.nombre}</p>
              <p className="text-sm text-[var(--sec)]">
                {d.tipo} · {d.estado === 'ACTIVO' ? 'Activo' : 'Revocado'}
                {d.ultimoUsoEn ? ` · Último uso ${formatoFechaHoraCorta(d.ultimoUsoEn)}` : ''}
              </p>
            </div>
            {d.estado === 'ACTIVO' ? (
              <Boton variante="secundario" onClick={() => void revocar(d.id, d.nombre)} aria-label={`Revocar ${d.nombre}`}>
                Revocar
              </Boton>
            ) : null}
          </li>
        ))}
        {lista.length === 0 ? (
          <li className="px-4 py-6 text-center text-sm text-[var(--sec)]">No hay dispositivos registrados.</li>
        ) : null}
      </ul>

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
        <form id={ID_REGISTRO} className="flex flex-col gap-4" onSubmit={(e) => void registrar(e)}>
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
          <label className="flex min-h-[44px] flex-col gap-1 text-sm">
            <span className="etiqueta texto-secundario">Tipo</span>
            <select
              className="min-h-[44px] border border-[var(--linf)] bg-[var(--bg)] px-3"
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