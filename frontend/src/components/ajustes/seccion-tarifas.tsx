'use client';

import { useMemo, useState } from 'react';
import {
  calcularCobroTiempo,
  type CrearTarifa,
  type TarifaAplicada,
  type TarifaDetalle,
} from '@taco/shared';
import { useSesion } from '@/components/providers/contexto-sesion';
import { Boton } from '@/components/ui/boton';
import { CampoEntero, CampoMonto, CampoNombre, CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar, confirmar } from '@/components/ui/dialogo';
import { CLAVE_TARIFAS, useInvalidarAjustes, useTarifas } from '@/hooks/use-ajustes';
import { cambiarEstadoTarifa, crearTarifa } from '@/services/tarifas.service';
import { ErrorApiCliente } from '@/services/api';
import { formatoBs, formatoDuracion } from '@/utils/formato';
import { EstadoCarga, EstadoError, MarcoAjustes } from './estado-carga';

const ID_TARIFA = 'form-tarifa-nueva';
const TARIFA_VACIA: CrearTarifa = {
  nombre: '',
  modalidad: 'POR_HORA',
  minutosBloque: 15,
  minutosTolerancia: 3,
  minutosMinimo: 30,
  redondeo: 0.5,
  precioPaquete: null,
  minutosPaquete: null,
  franjas: [
    {
      nombre: 'Todo el día',
      diasSemana: [1, 2, 3, 4, 5, 6, 7],
      horaInicio: '08:00',
      horaFin: '02:00',
      precioHora: 20,
    },
  ],
};

function aTarifaAplicada(t: TarifaDetalle | CrearTarifa, zonaHoraria: string): TarifaAplicada {
  return {
    modalidad: t.modalidad,
    minutosBloque: t.minutosBloque,
    minutosTolerancia: t.minutosTolerancia,
    minutosMinimo: t.minutosMinimo,
    redondeo: t.redondeo,
    precioPaquete: t.precioPaquete,
    minutosPaquete: t.minutosPaquete,
    franjas: t.franjas,
    cruceFranja: 'PRORRATEO',
    zonaHoraria,
  };
}

export function SeccionTarifas() {
  const { usuario } = useSesion();
  const zona = usuario.sucursal?.zonaHoraria ?? 'America/La_Paz';
  const consulta = useTarifas(true);
  const invalidar = useInvalidarAjustes();
  const [simMinutos, setSimMinutos] = useState('60');
  const [tarifaSim, setTarifaSim] = useState<string>('');
  const [dialogo, setDialogo] = useState(false);
  const [borrador, setBorrador] = useState<CrearTarifa>(TARIFA_VACIA);
  const [enviando, setEnviando] = useState(false);

  const tarifas = useMemo(() => consulta.data ?? [], [consulta.data]);

  const simulacion = useMemo(() => {
    const id = tarifaSim || tarifas.find((t) => t.estado === 'ACTIVO')?.id;
    const tarifa = tarifas.find((t) => t.id === id);
    if (!tarifa || tarifa.modalidad === 'SIN_TIEMPO') return null;
    const ahora = new Date();
    const minutos = Number(simMinutos) || 0;
    const fin = new Date(ahora.getTime() + minutos * 60_000);
    return calcularCobroTiempo({
      inicio: ahora,
      fin,
      pausas: [],
      modalidad: 'LIBRE',
      tarifa: aTarifaAplicada(tarifa, zona),
    });
  }, [tarifas, tarifaSim, simMinutos, zona]);

  const alternarEstado = async (t: TarifaDetalle) => {
    const activar = t.estado === 'INACTIVO';
    if (!activar) {
      const ok = await confirmar({
        titulo: 'Desactivar tarifa',
        mensaje: `«${t.nombre}» dejará de estar disponible para mesas nuevas.`,
        confirmarTexto: 'Desactivar',
      });
      if (!ok) return;
    }
    try {
      await cambiarEstadoTarifa(t.id, { estado: activar ? 'ACTIVO' : 'INACTIVO', version: t.version });
      invalidar([CLAVE_TARIFAS]);
    } catch (err) {
      await avisar({
        titulo: 'No se actualizó',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    }
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    try {
      await crearTarifa(borrador);
      setDialogo(false);
      setBorrador(TARIFA_VACIA);
      invalidar([CLAVE_TARIFAS]);
      await avisar({ titulo: 'Tarifa creada', mensaje: 'Ya puedes asignarla a las mesas.' });
    } catch (err) {
      if (err instanceof ErrorApiCliente) {
        await avisar({ titulo: 'Revisa la tarifa', mensaje: err.message });
      } else {
        await avisar({
          titulo: 'No se guardó',
          mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
        });
      }
    } finally {
      setEnviando(false);
    }
  };

  if (consulta.isLoading) return <EstadoCarga />;
  if (consulta.error) {
    return <EstadoError mensaje={consulta.error.message} onReintentar={() => void consulta.refetch()} />;
  }

  return (
    <MarcoAjustes titulo="Tarifas" descripcion="Precios por franja horaria y vista previa del cobro por tiempo.">
      <div className="flex flex-wrap gap-3">
        <Boton variante="primario" onClick={() => setDialogo(true)}>
          Nueva tarifa
        </Boton>
      </div>

      <div className="border border-[var(--linf)] bg-[var(--sup)]">
        <h3 className="etiqueta texto-secundario border-b border-[var(--lin)] px-4 py-3">Listado</h3>
        <ul className="divide-y divide-[var(--lin)]">
          {tarifas.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="font-semibold text-[var(--txt)]">{t.nombre}</p>
                <p className="text-sm text-[var(--sec)]">
                  {t.modalidad} · {t.franjas.length} franja{t.franjas.length === 1 ? '' : 's'} · {t.mesas} mesa
                  {t.mesas === 1 ? '' : 's'} · {t.estado === 'ACTIVO' ? 'Activa' : 'Inactiva'}
                </p>
              </div>
              <Boton variante="secundario" onClick={() => void alternarEstado(t)}>
                {t.estado === 'ACTIVO' ? 'Desactivar' : 'Activar'}
              </Boton>
            </li>
          ))}
          {tarifas.length === 0 ? (
            <li className="px-4 py-6 text-center text-sm text-[var(--sec)]">No hay tarifas todavía.</li>
          ) : null}
        </ul>
      </div>

      <div className="border border-[var(--linf)] bg-[var(--ele)] p-4 lg:p-5">
        <h3 className="titulo-sm mb-3">Simulador de cobro</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex min-h-[44px] flex-col gap-1 text-sm">
            <span className="etiqueta texto-secundario">Tarifa</span>
            <select
              className="min-h-[44px] border border-[var(--linf)] bg-[var(--bg)] px-3"
              value={tarifaSim}
              onChange={(e) => setTarifaSim(e.target.value)}
            >
              <option value="">Activa por defecto</option>
              {tarifas.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                </option>
              ))}
            </select>
          </label>
          <CampoEntero etiqueta="Minutos jugados" valor={simMinutos} onCambio={setSimMinutos} />
        </div>
        {simulacion ? (
          <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-[var(--sec)]">Minutos cobrados</dt>
              <dd className="font-semibold">{formatoDuracion(simulacion.minutosCobrados)}</dd>
            </div>
            <div>
              <dt className="text-[var(--sec)]">Monto estimado</dt>
              <dd className="font-semibold text-[var(--txt)]">{formatoBs(simulacion.monto)}</dd>
            </div>
            {simulacion.detalle.length > 0 ? (
              <div className="sm:col-span-2">
                <p className="mb-1 text-[var(--sec)]">Detalle</p>
                <ul className="divide-y divide-[var(--lin)] border border-[var(--linf)]">
                  {simulacion.detalle.map((d) => (
                    <li key={d.franja} className="flex justify-between px-3 py-2 text-sm">
                      <span>
                        {d.franja} · {formatoDuracion(d.minutos)}
                      </span>
                      <span>{formatoBs(d.monto)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </dl>
        ) : (
          <p className="mt-3 text-sm text-[var(--sec)]">Elige una tarifa con cobro por tiempo para simular.</p>
        )}
      </div>

      <Dialogo
        abierto={dialogo}
        titulo="Nueva tarifa"
        mensaje="La primera franja cubre el horario habitual; luego puedes afinar desde el backend si hace falta."
        onCerrar={() => setDialogo(false)}
        amplio
        acciones={
          <>
            <Boton variante="fantasma" onClick={() => setDialogo(false)}>
              Cancelar
            </Boton>
            <Boton type="submit" form={ID_TARIFA} variante="primario" disabled={enviando} aria-busy={enviando}>
              Crear
            </Boton>
          </>
        }
      >
        <form id={ID_TARIFA} className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => void guardar(e)}>
          <CampoNombre etiqueta="Nombre" valor={borrador.nombre} onCambio={(v) => setBorrador((p) => ({ ...p, nombre: v }))} />
          <label className="flex min-h-[44px] flex-col gap-1 text-sm">
            <span className="etiqueta texto-secundario">Modalidad</span>
            <select
              className="min-h-[44px] border border-[var(--linf)] bg-[var(--bg)] px-3"
              value={borrador.modalidad}
              onChange={(e) =>
                setBorrador((p) => ({
                  ...p,
                  modalidad: e.target.value as CrearTarifa['modalidad'],
                }))
              }
            >
              <option value="POR_HORA">Por hora</option>
              <option value="PAQUETE">Paquete</option>
              <option value="SIN_TIEMPO">Sin tiempo</option>
            </select>
          </label>
          <CampoEntero
            etiqueta="Minutos por bloque"
            valor={String(borrador.minutosBloque)}
            onCambio={(v) => setBorrador((p) => ({ ...p, minutosBloque: Number(v) || 15 }))}
          />
          <CampoEntero
            etiqueta="Tolerancia (min)"
            valor={String(borrador.minutosTolerancia)}
            onCambio={(v) => setBorrador((p) => ({ ...p, minutosTolerancia: Number(v) || 0 }))}
          />
          <CampoEntero
            etiqueta="Mínimo (min)"
            valor={String(borrador.minutosMinimo)}
            onCambio={(v) => setBorrador((p) => ({ ...p, minutosMinimo: Number(v) || 0 }))}
          />
          <CampoMonto etiqueta="Redondeo (Bs)" valor={borrador.redondeo} onCambio={(v) => setBorrador((p) => ({ ...p, redondeo: v ?? 0 }))} />
          {borrador.modalidad === 'PAQUETE' ? (
            <>
              <CampoMonto etiqueta="Precio paquete" valor={borrador.precioPaquete} onCambio={(v) => setBorrador((p) => ({ ...p, precioPaquete: v }))} />
              <CampoEntero
                etiqueta="Minutos paquete"
                valor={borrador.minutosPaquete != null ? String(borrador.minutosPaquete) : ''}
                onCambio={(v) =>
                  setBorrador((p) => ({
                    ...p,
                    minutosPaquete: v.trim() === '' ? null : Number(v) || null,
                  }))
                }
              />
            </>
          ) : null}
          <div className="sm:col-span-2 border-t border-[var(--lin)] pt-4">
            <p className="etiqueta texto-secundario mb-2">Franja inicial</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <CampoNombre
                etiqueta="Nombre franja"
                valor={borrador.franjas[0]?.nombre ?? ''}
                onCambio={(v) =>
                  setBorrador((p) => ({
                    ...p,
                    franjas: [{ ...p.franjas[0]!, nombre: v }],
                  }))
                }
              />
              <CampoMonto
                etiqueta="Precio hora (Bs)"
                valor={borrador.franjas[0]?.precioHora ?? null}
                onCambio={(v) =>
                  setBorrador((p) => ({
                    ...p,
                    franjas: [{ ...p.franjas[0]!, precioHora: v ?? 0 }],
                  }))
                }
              />
              <CampoTexto
                etiqueta="Desde (HH:mm)"
                valor={borrador.franjas[0]?.horaInicio ?? '08:00'}
                onCambio={(v) =>
                  setBorrador((p) => ({
                    ...p,
                    franjas: [{ ...p.franjas[0]!, horaInicio: v }],
                  }))
                }
              />
              <CampoTexto
                etiqueta="Hasta (HH:mm)"
                valor={borrador.franjas[0]?.horaFin ?? '02:00'}
                onCambio={(v) =>
                  setBorrador((p) => ({
                    ...p,
                    franjas: [{ ...p.franjas[0]!, horaFin: v }],
                  }))
                }
              />
            </div>
          </div>
        </form>
      </Dialogo>
    </MarcoAjustes>
  );
}