'use client';

import { useId, useMemo, useState } from 'react';
import {
  actualizarTarifaSchema,
  calcularCobroTiempo,
  crearTarifaSchema,
  type ActualizarTarifa,
  type CrearTarifa,
  type TarifaAplicada,
  type TarifaDetalle,
} from '@taco/shared';
import { useSesion } from '@/components/providers/contexto-sesion';
import { Boton } from '@/components/ui/boton';
import { CLASE_CONTROL_COMPACTO, CamposCompactos } from '@/components/ui/campo';
import { CampoEntero, CampoMonto, CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar, confirmar } from '@/components/ui/dialogo';
import { CLAVE_TARIFAS, useInvalidarAjustes, useTarifas } from '@/hooks/use-ajustes';
import { actualizarTarifa, cambiarEstadoTarifa, crearTarifa } from '@/services/tarifas.service';
import { ErrorApiCliente } from '@/services/api';
import { formatoBs, formatoDuracion } from '@/utils/formato';
import { EstadoCarga, EstadoError, MarcoAjustes } from './estado-carga';

const ID_TARIFA = 'form-tarifa-nueva';
const BLOQUES_RAPIDOS = [5, 10, 15, 30, 60] as const;
const MINUTOS_EJEMPLO = [20, 30, 60, 65, 90, 120] as const;

const ETIQUETA_MODALIDAD: Record<CrearTarifa['modalidad'], string> = {
  POR_HORA: 'Por hora',
  PAQUETE: 'Paquete',
  SIN_TIEMPO: 'Sin tiempo',
};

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

function aTarifaAplicada(t: TarifaDetalle | CrearTarifa | ActualizarTarifa, zonaHoraria: string): TarifaAplicada {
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

function aEdicion(t: TarifaDetalle): ActualizarTarifa {
  return {
    nombre: t.nombre,
    modalidad: t.modalidad,
    minutosBloque: t.minutosBloque,
    minutosTolerancia: t.minutosTolerancia,
    minutosMinimo: t.minutosMinimo,
    redondeo: t.redondeo,
    precioPaquete: t.precioPaquete,
    minutosPaquete: t.minutosPaquete,
    franjas: t.franjas.map((f) => ({ ...f, diasSemana: [...f.diasSemana] })),
    version: t.version,
  };
}

function resumenPrecioTarifa(t: TarifaDetalle): string {
  if (t.modalidad === 'SIN_TIEMPO') return 'Sin reloj';
  if (t.modalidad === 'PAQUETE' && t.precioPaquete != null && t.minutosPaquete != null) {
    return `${formatoBs(t.precioPaquete)} / ${formatoDuracion(t.minutosPaquete)}`;
  }
  if (t.franjas.length === 0) return ETIQUETA_MODALIDAD[t.modalidad];
  if (t.franjas.length === 1) return `${formatoBs(t.franjas[0]!.precioHora)}/h`;
  return t.franjas.map((f) => `${f.nombre} ${f.precioHora}`).join(' · ');
}

export function SeccionTarifas() {
  const { usuario } = useSesion();
  const zona = usuario.sucursal?.zonaHoraria ?? 'America/La_Paz';
  const consulta = useTarifas(true);
  const invalidar = useInvalidarAjustes();

  const [seleccionadaId, setSeleccionadaId] = useState<string | null>(null);
  const [edicion, setEdicion] = useState<{ id: string; datos: ActualizarTarifa } | null>(null);
  const [erroresEdicion, setErroresEdicion] = useState<Record<string, string>>({});
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);

  const [simMinutos, setSimMinutos] = useState('65');
  const [dialogo, setDialogo] = useState(false);
  const [borrador, setBorrador] = useState<CrearTarifa>(TARIFA_VACIA);
  const [enviando, setEnviando] = useState(false);
  const [ediEnterosTarifa, setEdiEnterosTarifa] = useState<Record<string, string>>({});
  const [erroresTarifa, setErroresTarifa] = useState<Record<string, string>>({});

  const idHoraInicio = useId();
  const idHoraFin = useId();

  const tarifas = useMemo(() => consulta.data ?? [], [consulta.data]);

  const tarifaActiva = useMemo(() => {
    if (tarifas.length === 0) return null;
    if (seleccionadaId) {
      const encontrada = tarifas.find((t) => t.id === seleccionadaId);
      if (encontrada) return encontrada;
    }
    return tarifas.find((t) => t.estado === 'ACTIVO') ?? tarifas[0] ?? null;
  }, [tarifas, seleccionadaId]);

  const datosEditor: ActualizarTarifa | null = useMemo(() => {
    if (!tarifaActiva) return null;
    if (edicion && edicion.id === tarifaActiva.id) return edicion.datos;
    return aEdicion(tarifaActiva);
  }, [tarifaActiva, edicion]);

  const hayCambios = Boolean(tarifaActiva && edicion && edicion.id === tarifaActiva.id);

  const actualizarEditor = (fn: (actual: ActualizarTarifa) => ActualizarTarifa) => {
    if (!tarifaActiva || !datosEditor) return;
    setEdicion({ id: tarifaActiva.id, datos: fn(datosEditor) });
  };

  const simulacion = useMemo(() => {
    if (!datosEditor || datosEditor.modalidad === 'SIN_TIEMPO' || datosEditor.franjas.length === 0) return null;
    const ahora = new Date();
    const minutos = Math.max(0, Number(simMinutos) || 0);
    const fin = new Date(ahora.getTime() + minutos * 60_000);
    try {
      return calcularCobroTiempo({
        inicio: ahora,
        fin,
        pausas: [],
        modalidad: 'LIBRE',
        tarifa: aTarifaAplicada(datosEditor, zona),
      });
    } catch {
      return null;
    }
  }, [datosEditor, simMinutos, zona]);

  const ejemplosSimulador = useMemo(() => {
    if (!datosEditor || datosEditor.modalidad === 'SIN_TIEMPO' || datosEditor.franjas.length === 0) return [];
    const ahora = new Date();
    const tarifaAplicada = aTarifaAplicada(datosEditor, zona);
    return MINUTOS_EJEMPLO.map((min) => {
      try {
        const res = calcularCobroTiempo({
          inicio: ahora,
          fin: new Date(ahora.getTime() + min * 60_000),
          pausas: [],
          modalidad: 'LIBRE',
          tarifa: tarifaAplicada,
        });
        return { min, monto: res.monto, cobrados: res.minutosCobrados };
      } catch {
        return { min, monto: 0, cobrados: min };
      }
    });
  }, [datosEditor, zona]);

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
      setEdicion(null);
      invalidar([CLAVE_TARIFAS]);
    } catch (err) {
      await avisar({
        titulo: 'No se actualizó',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    }
  };

  const guardarEdicion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tarifaActiva || !datosEditor || guardandoEdicion) return;
    const parsed = actualizarTarifaSchema.safeParse(datosEditor);
    if (!parsed.success) {
      const mapa: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const clave = issue.path.map(String).join('.') || '_';
        if (!mapa[clave]) mapa[clave] = issue.message;
      }
      setErroresEdicion(mapa);
      return;
    }
    setErroresEdicion({});
    setGuardandoEdicion(true);
    try {
      await actualizarTarifa(tarifaActiva.id, parsed.data);
      setEdicion(null);
      invalidar([CLAVE_TARIFAS]);
      await avisar({ titulo: 'Regla guardada', mensaje: `«${parsed.data.nombre}» quedó actualizada.` });
    } catch (err) {
      await avisar({
        titulo: 'No se guardó la tarifa',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    } finally {
      setGuardandoEdicion(false);
    }
  };

  const guardarNueva = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    const parsed = crearTarifaSchema.safeParse(borrador);
    if (!parsed.success) {
      const mapa: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const clave = issue.path.map(String).join('.') || '_';
        if (!mapa[clave]) mapa[clave] = issue.message;
      }
      setErroresTarifa(mapa);
      return;
    }
    setErroresTarifa({});
    setEnviando(true);
    try {
      const creada = await crearTarifa(parsed.data);
      setDialogo(false);
      setBorrador(TARIFA_VACIA);
      setSeleccionadaId(creada.id);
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

  const ajustarSimMinutos = (delta: number) => {
    const actual = Number(simMinutos) || 0;
    setSimMinutos(String(Math.max(0, Math.min(1440, actual + delta))));
  };

  if (consulta.isLoading) return <EstadoCarga />;
  if (consulta.error) {
    return <EstadoError mensaje={consulta.error.message} onReintentar={() => void consulta.refetch()} />;
  }

  return (
    <MarcoAjustes titulo="Tarifas" descripcion="Reglas por franja horaria, bloques y simulador en vivo.">
      <div className="grid min-w-0 grid-cols-1 items-start gap-3 xl:grid-cols-12">
        {/* Columna izquierda: lista compacta de reglas */}
        <section
          className="flex min-w-0 flex-col overflow-hidden rounded-md border border-[var(--linf)] bg-[var(--sup)] xl:col-span-3"
          aria-label="Reglas de tarifas"
        >
          <header className="flex items-center justify-between gap-2 border-b border-[var(--lin)] px-3 py-2">
            <h3 className="etiqueta text-[var(--sec)]">Reglas ({tarifas.length})</h3>
            <Boton
              variante="primario"
              className="!px-3"
              onClick={() => {
                setEdiEnterosTarifa({});
                setErroresTarifa({});
                setDialogo(true);
              }}
            >
              + Nueva
            </Boton>
          </header>
          <ul className="divide-y divide-[var(--lin)]">
            {tarifas.map((t) => {
              const activa = t.id === tarifaActiva?.id;
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    aria-current={activa ? 'true' : undefined}
                    onClick={() => {
                      setSeleccionadaId(t.id);
                      setErroresEdicion({});
                    }}
                    className={[
                      'flex min-h-[48px] w-full items-center justify-between gap-2 px-3 py-2 text-left',
                      activa
                        ? 'bg-[var(--ele)]'
                        : 'hover:bg-[var(--ele)]/50',
                      t.estado === 'INACTIVO' ? 'opacity-60' : '',
                    ].join(' ')}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--txt)]">{t.nombre}</p>
                      <p className="truncate text-xs text-[var(--sec)]">{resumenPrecioTarifa(t)}</p>
                    </div>
                    <span className="cifras-sm shrink-0 text-[var(--sec)]">
                      {t.mesas} {t.mesas === 1 ? 'mesa' : 'mesas'}
                    </span>
                  </button>
                </li>
              );
            })}
            {tarifas.length === 0 ? (
              <li className="px-3 py-5 text-center text-sm text-[var(--sec)]">No hay tarifas todavía.</li>
            ) : null}
          </ul>
        </section>

        {/* Columna central: editor compacto de la regla seleccionada */}
        <section
          className="flex min-w-0 flex-col overflow-hidden rounded-md border border-[var(--linf)] bg-[var(--sup)] xl:col-span-5"
          aria-label="Editor de tarifa"
        >
          {!tarifaActiva || !datosEditor ? (
            <p className="p-4 text-center text-sm text-[var(--sec)]">Selecciona o crea una tarifa para editarla.</p>
          ) : (
            <form noValidate onSubmit={(e) => void guardarEdicion(e)} className="flex flex-col">
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--lin)] px-3 py-2">
                <div className="min-w-0">
                  <h3 className="titulo-md truncate">{tarifaActiva.nombre}</h3>
                  <p className="text-xs text-[var(--sec)]">
                    Aplica a {tarifaActiva.mesas} {tarifaActiva.mesas === 1 ? 'mesa' : 'mesas'} ·{' '}
                    {tarifaActiva.estado === 'ACTIVO' ? 'Activa' : 'Inactiva'}
                  </p>
                </div>
                <Boton
                  variante="secundario"
                  className="!px-3"
                  onClick={() => void alternarEstado(tarifaActiva)}
                  aria-label={
                    tarifaActiva.estado === 'ACTIVO'
                      ? `Desactivar tarifa ${tarifaActiva.nombre}`
                      : `Activar tarifa ${tarifaActiva.nombre}`
                  }
                >
                  {tarifaActiva.estado === 'ACTIVO' ? 'Desactivar' : 'Activar'}
                </Boton>
              </header>

              <CamposCompactos>
                <div className="flex flex-col gap-2.5 p-3">
                  <div className="grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-12 [&>*]:min-w-0">
                    <div className="sm:col-span-7">
                      <CampoTexto
                        etiqueta="Nombre"
                        valor={datosEditor.nombre}
                        onCambio={(v) => actualizarEditor((p) => ({ ...p, nombre: v }))}
                        mensajeError={erroresEdicion.nombre}
                        disabled={guardandoEdicion}
                      />
                    </div>
                    <label className="flex flex-col gap-0.5 text-sm sm:col-span-5">
                      <span className="etiqueta texto-secundario text-xs leading-tight">Modalidad</span>
                      <select
                        className={CLASE_CONTROL_COMPACTO}
                        value={datosEditor.modalidad}
                        disabled={guardandoEdicion}
                        onChange={(e) => {
                          const nuevaModalidad = e.target.value as ActualizarTarifa['modalidad'];
                          actualizarEditor((p) => ({
                            ...p,
                            modalidad: nuevaModalidad,
                            franjas:
                              nuevaModalidad !== 'SIN_TIEMPO' && p.franjas.length === 0
                                ? TARIFA_VACIA.franjas.map((f) => ({ ...f, diasSemana: [...f.diasSemana] }))
                                : p.franjas,
                          }));
                        }}
                      >
                        <option value="POR_HORA">Por hora</option>
                        <option value="PAQUETE">Paquete</option>
                        <option value="SIN_TIEMPO">Sin tiempo</option>
                      </select>
                    </label>
                  </div>

                {datosEditor.modalidad !== 'SIN_TIEMPO' ? (
                  <>
                    {/* Franjas */}
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="etiqueta text-[var(--sec)]">Franjas ({datosEditor.franjas.length})</span>
                        <button
                          type="button"
                          disabled={guardandoEdicion}
                          onClick={() =>
                            actualizarEditor((p) => ({
                              ...p,
                              franjas: [
                                ...p.franjas,
                                {
                                  nombre: `Franja ${p.franjas.length + 1}`,
                                  diasSemana: [1, 2, 3, 4, 5, 6, 7],
                                  horaInicio: '18:00',
                                  horaFin: '02:00',
                                  precioHora: 20,
                                },
                              ],
                            }))
                          }
                          className="min-h-[44px] rounded-sm px-2 text-xs font-semibold text-[var(--neon)]"
                        >
                          + Agregar franja
                        </button>
                      </div>
                      {erroresEdicion.franjas ? (
                        <p className="text-xs text-[var(--ocupada)]" role="alert">
                          {erroresEdicion.franjas}
                        </p>
                      ) : null}
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {datosEditor.franjas.map((franja, idx) => (
                          <div
                            key={idx}
                            className="flex flex-col gap-2 rounded-md border border-[var(--linf)] bg-[var(--bg)] p-2.5"
                          >
                            <div className="flex items-start justify-between gap-1.5">
                              <div className="min-w-0 flex-1">
                                <CampoTexto
                                  etiqueta="Franja"
                                  valor={franja.nombre}
                                  onCambio={(v) =>
                                    actualizarEditor((p) => ({
                                      ...p,
                                      franjas: p.franjas.map((f, i) => (i === idx ? { ...f, nombre: v } : f)),
                                    }))
                                  }
                                  disabled={guardandoEdicion}
                                />
                              </div>
                              {datosEditor.franjas.length > 1 ? (
                                <button
                                  type="button"
                                  disabled={guardandoEdicion}
                                  onClick={() =>
                                    actualizarEditor((p) => ({
                                      ...p,
                                      franjas: p.franjas.filter((_, i) => i !== idx),
                                    }))
                                  }
                                  className="mt-5 min-h-[44px] rounded-sm px-2 text-xs font-semibold text-[var(--sec)] hover:text-[var(--ocupada)]"
                                  aria-label={`Quitar franja ${franja.nombre}`}
                                >
                                  Quitar
                                </button>
                              ) : null}
                            </div>

                            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                              <label className="flex flex-col gap-1">
                                <span className="etiqueta text-[var(--sec)]">Desde</span>
                                <input
                                  type="time"
                                  value={franja.horaInicio}
                                  disabled={guardandoEdicion}
                                  onChange={(e) =>
                                    actualizarEditor((p) => ({
                                      ...p,
                                      franjas: p.franjas.map((f, i) =>
                                        i === idx ? { ...f, horaInicio: e.target.value } : f,
                                      ),
                                    }))
                                  }
                                  className="min-h-[44px] w-full rounded-sm border border-[var(--linf)] bg-[var(--sup)] px-2 text-xs text-[var(--txt)]"
                                />
                              </label>
                              <label className="flex flex-col gap-1">
                                <span className="etiqueta text-[var(--sec)]">Hasta</span>
                                <input
                                  type="time"
                                  value={franja.horaFin}
                                  disabled={guardandoEdicion}
                                  onChange={(e) =>
                                    actualizarEditor((p) => ({
                                      ...p,
                                      franjas: p.franjas.map((f, i) =>
                                        i === idx ? { ...f, horaFin: e.target.value } : f,
                                      ),
                                    }))
                                  }
                                  className="min-h-[44px] w-full rounded-sm border border-[var(--linf)] bg-[var(--sup)] px-2 text-xs text-[var(--txt)]"
                                />
                              </label>
                            </div>

                            <CampoMonto
                              etiqueta="Bs / hora"
                              valor={franja.precioHora}
                              onCambio={(v) =>
                                actualizarEditor((p) => ({
                                  ...p,
                                  franjas: p.franjas.map((f, i) =>
                                    i === idx ? { ...f, precioHora: v ?? 0 } : f,
                                  ),
                                }))
                              }
                              disabled={guardandoEdicion}
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Selector rápido de bloque */}
                    <div className="flex flex-col gap-1.5">
                      <span className="etiqueta text-[var(--sec)]">Bloque (min)</span>
                      <div className="grid grid-cols-3 gap-1.5 min-[420px]:grid-cols-5" role="group" aria-label="Minutos por bloque">
                        {BLOQUES_RAPIDOS.map((min) => {
                          const activo = datosEditor.minutosBloque === min;
                          return (
                            <button
                              key={min}
                              type="button"
                              aria-pressed={activo}
                              disabled={guardandoEdicion}
                              onClick={() => actualizarEditor((p) => ({ ...p, minutosBloque: min }))}
                              className={[
                                'cifras-sm min-h-[44px] rounded-sm border font-semibold',
                                activo
                                  ? 'border-[var(--txt)] bg-[var(--txt)] text-[var(--bg)]'
                                  : 'border-[var(--linf)] bg-[var(--bg)] text-[var(--txt)]',
                              ].join(' ')}
                            >
                              {min}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Tolerancia, mínimo y redondeo en 3 columnas cortas */}
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <CampoEntero
                        etiqueta="Tol. (min)"
                        valor={String(datosEditor.minutosTolerancia)}
                        onCambio={(v) => {
                          if (v.trim() === '' || !Number.isNaN(Number(v))) {
                            actualizarEditor((p) => ({ ...p, minutosTolerancia: Number(v) || 0 }));
                          }
                        }}
                        mensajeError={erroresEdicion.minutosTolerancia}
                        disabled={guardandoEdicion}
                      />
                      <CampoEntero
                        etiqueta="Mín. (min)"
                        valor={String(datosEditor.minutosMinimo)}
                        onCambio={(v) => {
                          if (v.trim() === '' || !Number.isNaN(Number(v))) {
                            actualizarEditor((p) => ({ ...p, minutosMinimo: Number(v) || 0 }));
                          }
                        }}
                        mensajeError={erroresEdicion.minutosMinimo}
                        disabled={guardandoEdicion}
                      />
                      <CampoMonto
                        etiqueta="Red. (Bs)"
                        valor={datosEditor.redondeo}
                        onCambio={(v) => actualizarEditor((p) => ({ ...p, redondeo: v ?? 0 }))}
                        mensajeError={erroresEdicion.redondeo}
                        disabled={guardandoEdicion}
                      />
                    </div>

                    {datosEditor.modalidad === 'PAQUETE' ? (
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <CampoMonto
                          etiqueta="Precio paquete (Bs)"
                          valor={datosEditor.precioPaquete}
                          onCambio={(v) => actualizarEditor((p) => ({ ...p, precioPaquete: v }))}
                          mensajeError={erroresEdicion.precioPaquete}
                          disabled={guardandoEdicion}
                        />
                        <CampoEntero
                          etiqueta="Minutos paquete"
                          valor={datosEditor.minutosPaquete != null ? String(datosEditor.minutosPaquete) : ''}
                          onCambio={(v) =>
                            actualizarEditor((p) => ({
                              ...p,
                              minutosPaquete: v.trim() === '' ? null : Number(v) || null,
                            }))
                          }
                          mensajeError={erroresEdicion.minutosPaquete}
                          disabled={guardandoEdicion}
                        />
                      </div>
                    ) : null}
                  </>
                ) : (
                  <p className="rounded-md border border-[var(--lin)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--sec)]">
                    Esta tarifa no cobra tiempo: las mesas asignadas solo suman consumo de productos.
                  </p>
                )}
                </div>
              </CamposCompactos>

              <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--lin)] bg-[var(--ele)] px-3 py-2">
                <Boton
                  variante="fantasma"
                  className="!px-3"
                  disabled={!hayCambios || guardandoEdicion}
                  onClick={() => {
                    setEdicion(null);
                    setErroresEdicion({});
                  }}
                >
                  Descartar
                </Boton>
                <Boton
                  type="submit"
                  variante="primario"
                  className="!px-4"
                  disabled={!hayCambios || guardandoEdicion}
                  aria-busy={guardandoEdicion}
                >
                  {guardandoEdicion ? 'Guardando…' : 'Guardar regla'}
                </Boton>
              </footer>
            </form>
          )}
        </section>

        {/* Columna derecha: simulador compacto con ejemplos */}
        <section
          className="flex min-w-0 flex-col overflow-hidden rounded-md border border-[var(--linf)] bg-[var(--sup)] xl:col-span-4"
          aria-label="Simulador de cobro"
        >
          <header className="flex items-center justify-between gap-2 border-b border-[var(--lin)] px-3 py-2">
            <h3 className="etiqueta text-[var(--sec)]">Simulador</h3>
            {tarifaActiva ? <span className="truncate text-xs font-semibold">{tarifaActiva.nombre}</span> : null}
          </header>

          <div className="flex flex-col gap-2.5 p-3">
            <div className="flex items-end gap-2">
              <Boton
                variante="secundario"
                className="min-w-[44px] !px-3"
                onClick={() => ajustarSimMinutos(-5)}
                aria-label="Restar 5 minutos"
              >
                −
              </Boton>
              <div className="min-w-0 flex-1">
                <CampoEntero etiqueta="Minutos jugados" valor={simMinutos} onCambio={setSimMinutos} />
              </div>
              <Boton
                variante="secundario"
                className="min-w-[44px] !px-3"
                onClick={() => ajustarSimMinutos(5)}
                aria-label="Sumar 5 minutos"
              >
                +
              </Boton>
            </div>

            {simulacion ? (
              <>
                <div className="flex items-baseline justify-between gap-2 rounded-md border border-[var(--lin)] bg-[var(--bg)] px-3 py-2">
                  <div>
                    <p className="etiqueta text-[var(--sec)]">Cobra</p>
                    <p className="cifras-sm text-[var(--sec)]">{formatoDuracion(simulacion.minutosCobrados)}</p>
                  </div>
                  <p className="cifras-xl min-w-0 break-words text-right text-[var(--neon)]" aria-live="polite">
                    {formatoBs(simulacion.monto)}
                  </p>
                </div>

                {simulacion.detalle.length > 0 ? (
                  <ul className="divide-y divide-[var(--lin)] overflow-hidden rounded-md border border-[var(--lin)] bg-[var(--bg)] text-xs">
                    {simulacion.detalle.map((d) => (
                      <li key={d.franja} className="flex items-center justify-between gap-2 px-3 py-1.5">
                        <span className="truncate text-[var(--sec)]">
                          {d.franja} · {formatoDuracion(d.minutos)}
                        </span>
                        <span className="cifras-sm shrink-0">{formatoBs(d.monto)}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}

                {ejemplosSimulador.length > 0 ? (
                  <div className="flex flex-col gap-1">
                    <span className="etiqueta text-[var(--sec)]">Ejemplos rápidos</span>
                    <ul className="divide-y divide-[var(--lin)] overflow-hidden rounded-md border border-[var(--lin)] bg-[var(--bg)] text-xs">
                      {ejemplosSimulador.map((ej) => {
                        const coincide = (Number(simMinutos) || 0) === ej.min;
                        return (
                          <li key={ej.min}>
                            <button
                              type="button"
                              onClick={() => setSimMinutos(String(ej.min))}
                              className={[
                                'flex min-h-[44px] w-full flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-1 text-left',
                                coincide
                                  ? 'bg-[var(--ele)]'
                                  : 'hover:bg-[var(--ele)]/50',
                              ].join(' ')}
                            >
                              <span className="cifras-sm text-[var(--sec)]">{formatoDuracion(ej.min)}</span>
                              <span className="cifras-sm font-semibold">{formatoBs(ej.monto)}</span>
                              <span className="min-w-0 text-xs text-[var(--sec)]">cobra {formatoDuracion(ej.cobrados)}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ) : null}
              </>
            ) : (
              <p className="text-xs text-[var(--sec)]">Elige una tarifa con cobro por tiempo para simular.</p>
            )}
          </div>
        </section>
      </div>

      {/* Diálogo compacto para nueva tarifa */}
      <Dialogo
        abierto={dialogo}
        titulo="Nueva tarifa"
        mensaje="Define la modalidad, los bloques y la franja horaria inicial."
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
        <form id={ID_TARIFA} noValidate className="flex flex-col gap-2.5" onSubmit={(e) => void guardarNueva(e)}>
          <div className="grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-12 [&>*]:min-w-0">
            <div className="sm:col-span-7">
              <CampoTexto
                etiqueta="Nombre"
                valor={borrador.nombre}
                onCambio={(v) => setBorrador((p) => ({ ...p, nombre: v }))}
                mensajeError={erroresTarifa.nombre}
                disabled={enviando}
              />
            </div>
            <label className="flex flex-col gap-0.5 text-sm sm:col-span-5">
              <span className="etiqueta texto-secundario text-xs leading-tight">Modalidad</span>
              <select
                className={CLASE_CONTROL_COMPACTO}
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
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <CampoEntero
              etiqueta="Bloque (min)"
              valor={ediEnterosTarifa.bloque ?? String(borrador.minutosBloque)}
              onCambio={(v) => {
                setEdiEnterosTarifa((p) => ({ ...p, bloque: v }));
                if (v.trim() !== '' && !Number.isNaN(Number(v))) setBorrador((p) => ({ ...p, minutosBloque: Number(v) }));
              }}
              mensajeError={erroresTarifa.minutosBloque}
            />
            <CampoEntero
              etiqueta="Tol. (min)"
              valor={ediEnterosTarifa.tolerancia ?? String(borrador.minutosTolerancia)}
              onCambio={(v) => {
                setEdiEnterosTarifa((p) => ({ ...p, tolerancia: v }));
                if (v.trim() !== '' && !Number.isNaN(Number(v))) setBorrador((p) => ({ ...p, minutosTolerancia: Number(v) }));
              }}
              mensajeError={erroresTarifa.minutosTolerancia}
            />
            <CampoEntero
              etiqueta="Mín. (min)"
              valor={ediEnterosTarifa.minimo ?? String(borrador.minutosMinimo)}
              onCambio={(v) => {
                setEdiEnterosTarifa((p) => ({ ...p, minimo: v }));
                if (v.trim() !== '' && !Number.isNaN(Number(v))) setBorrador((p) => ({ ...p, minutosMinimo: Number(v) }));
              }}
              mensajeError={erroresTarifa.minutosMinimo}
            />
            <CampoMonto
              etiqueta="Red. (Bs)"
              valor={borrador.redondeo}
              onCambio={(v) => setBorrador((p) => ({ ...p, redondeo: v ?? 0 }))}
              mensajeError={erroresTarifa.redondeo}
            />
          </div>

          {borrador.modalidad === 'PAQUETE' ? (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <CampoMonto
                etiqueta="Precio paquete (Bs)"
                valor={borrador.precioPaquete}
                onCambio={(v) => setBorrador((p) => ({ ...p, precioPaquete: v }))}
                mensajeError={erroresTarifa.precioPaquete}
              />
              <CampoEntero
                etiqueta="Minutos paquete"
                valor={borrador.minutosPaquete != null ? String(borrador.minutosPaquete) : ''}
                onCambio={(v) =>
                  setBorrador((p) => ({
                    ...p,
                    minutosPaquete: v.trim() === '' ? null : Number(v) || null,
                  }))
                }
                mensajeError={erroresTarifa.minutosPaquete}
              />
            </div>
          ) : null}

          {borrador.modalidad !== 'SIN_TIEMPO' ? (
            <div className="border-t border-[var(--lin)] pt-2.5">
              <p className="etiqueta texto-secundario mb-1.5 text-xs">Franja inicial</p>
              <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-12 [&>*]:min-w-0">
                <div className="sm:col-span-4">
                  <CampoTexto
                    etiqueta="Nombre franja"
                    valor={borrador.franjas[0]?.nombre ?? ''}
                    onCambio={(v) =>
                      setBorrador((p) => ({
                        ...p,
                        franjas: [{ ...p.franjas[0]!, nombre: v }],
                      }))
                    }
                  />
                </div>
                <div className="sm:col-span-2">
                  <CampoMonto
                    etiqueta="Bs / h"
                    valor={borrador.franjas[0]?.precioHora ?? null}
                    onCambio={(v) =>
                      setBorrador((p) => ({
                        ...p,
                        franjas: [{ ...p.franjas[0]!, precioHora: v ?? 0 }],
                      }))
                    }
                  />
                </div>
                <div className="flex flex-col gap-0.5 sm:col-span-3">
                  <label htmlFor={idHoraInicio} className="etiqueta texto-secundario text-xs leading-tight">
                    Desde
                  </label>
                  <input
                    id={idHoraInicio}
                    type="time"
                    disabled={enviando}
                    value={borrador.franjas[0]?.horaInicio ?? '08:00'}
                    onChange={(e) =>
                      setBorrador((p) => ({
                        ...p,
                        franjas: [{ ...p.franjas[0]!, horaInicio: e.target.value }],
                      }))
                    }
                    className={`${CLASE_CONTROL_COMPACTO} px-2`}
                  />
                </div>
                <div className="flex flex-col gap-0.5 sm:col-span-3">
                  <label htmlFor={idHoraFin} className="etiqueta texto-secundario text-xs leading-tight">
                    Hasta
                  </label>
                  <input
                    id={idHoraFin}
                    type="time"
                    disabled={enviando}
                    value={borrador.franjas[0]?.horaFin ?? '02:00'}
                    onChange={(e) =>
                      setBorrador((p) => ({
                        ...p,
                        franjas: [{ ...p.franjas[0]!, horaFin: e.target.value }],
                      }))
                    }
                    className={`${CLASE_CONTROL_COMPACTO} px-2`}
                  />
                </div>
              </div>
            </div>
          ) : null}
        </form>
      </Dialogo>
    </MarcoAjustes>
  );
}
