'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  actualizarMesaSchema,
  crearMesaSchema,
  crearTipoMesaSchema,
  crearZonaSchema,
  type ActualizarMesa,
  type CrearMesa,
  type MesaAdministrada,
  type TipoMesaDetalle,
  type ZonaDetalle,
} from '@taco/shared';
import { useSesion } from '@/components/providers/contexto-sesion';
import { Boton } from '@/components/ui/boton';
import { BotonIcono } from '@/components/ui/boton-icono';
import { CLASE_CONTROL_COMPACTO, CamposCompactos } from '@/components/ui/campo';
import { CampoCodigo, CampoEntero, CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar, confirmar } from '@/components/ui/dialogo';
import { Insignia } from '@/components/ui/insignia';
import { SelectorImagen } from '@/components/ui/selector-imagen';
import {
  CLAVE_MESAS,
  CLAVE_TIPOS_MESA,
  CLAVE_ZONAS,
  useInvalidarAjustes,
  useMesasAdmin,
  useTarifas,
  useTiposMesa,
  useZonas,
} from '@/hooks/use-ajustes';
import { actualizarMesa, crearMesa } from '@/services/mesas.service';
import { actualizarTipoMesa, actualizarZona, crearTipoMesa, crearZona, listarTiposMesaGestion } from '@/services/zonas.service';
import { ErrorApiCliente } from '@/services/api';
import { EstadoCarga, EstadoError, MarcoAjustes } from './estado-carga';

const ID_ZONA_NUEVA = 'form-zona-nueva';
const ID_MESA_NUEVA = 'form-mesa-nueva';
const ID_MESA_EDITAR = 'form-mesa-editar';
const ID_TIPO = 'form-tipo-mesa';

/** Bajo la misma raíz que los tipos activos: invalidar uno refresca los dos. */
const CLAVE_TIPOS_GESTION = [...CLAVE_TIPOS_MESA, 'gestion'] as const;

type Pestana = 'mesas' | 'zonas' | 'tipos';

/** Qué es cada cosa, en palabras del dueño. */
const PESTANAS: { id: Pestana; titulo: string; ayuda: string }[] = [
  {
    id: 'mesas',
    titulo: 'Mesas',
    ayuda: 'Cada mesa del local. Al crearla eliges en qué zona está, de qué tipo es y con qué tarifa cobra.',
  },
  {
    id: 'zonas',
    titulo: 'Zonas',
    ayuda: 'Sectores del local para agrupar las mesas en el salón: Planta baja, Terraza, Sala VIP…',
  },
  {
    id: 'tipos',
    titulo: 'Tipos de mesa',
    ayuda:
      'Qué clase de mesa es: Pool, Snooker, Carambola, Consumo… Dice si la mesa cobra por tiempo (con reloj) o solo lo que se consume. Valen para todas las sucursales.',
  },
];

const ESTADO_MESA: Record<MesaAdministrada['estado_fisico'], string> = {
  ACTIVA: 'Activa',
  MANTENIMIENTO: 'En mantenimiento',
  INACTIVA: 'Inactiva',
};

type BorradorTipo = { id: string | null; nombre: string; cobraTiempo: boolean };

export function SeccionMesasZonas() {
  const { usuario } = useSesion();
  const esDueno = usuario.usuario.esPropietario;
  const zonasQ = useZonas(true);
  const mesasQ = useMesasAdmin(true);
  const tiposQ = useTiposMesa(true);
  const tiposGestionQ = useQuery({ queryKey: CLAVE_TIPOS_GESTION, queryFn: listarTiposMesaGestion });
  const tarifasQ = useTarifas(true);
  const invalidar = useInvalidarAjustes();

  const [pestana, setPestana] = useState<Pestana>('mesas');
  const [nombreZona, setNombreZona] = useState('');
  const [dialogoMesa, setDialogoMesa] = useState(false);
  const [mesaEditar, setMesaEditar] = useState<MesaAdministrada | null>(null);
  const [borradorMesa, setBorradorMesa] = useState<Partial<ActualizarMesa>>({});
  const [vistaImagenMesa, setVistaImagenMesa] = useState<string | null>(null);
  const [enviandoEdicion, setEnviandoEdicion] = useState(false);
  const [enviandoZona, setEnviandoZona] = useState(false);
  const [enviandoMesa, setEnviandoMesa] = useState(false);
  const [erroresZona, setErroresZona] = useState<Record<string, string>>({});
  const [erroresMesa, setErroresMesa] = useState<Record<string, string>>({});
  const [mesaNueva, setMesaNueva] = useState<Partial<CrearMesa>>({
    codigo: '',
    nombre: '',
    tipoMesaId: '',
    colorInsignia: '#0B0B0B',
  });
  const [borradorTipo, setBorradorTipo] = useState<BorradorTipo | null>(null);
  const [errorTipo, setErrorTipo] = useState<string | undefined>();
  const [enviandoTipo, setEnviandoTipo] = useState(false);

  const crearZonaHandler = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enviandoZona) return;
    const parsed = crearZonaSchema.safeParse({ nombre: nombreZona });
    if (!parsed.success) {
      const mapa: Record<string, string> = {};
      for (const issue of parsed.error.issues) mapa[String(issue.path[0] ?? 'nombre')] = issue.message;
      setErroresZona(mapa);
      return;
    }
    setErroresZona({});
    setEnviandoZona(true);
    try {
      await crearZona(parsed.data);
      setNombreZona('');
      invalidar([CLAVE_ZONAS]);
      await avisar({ titulo: 'Zona creada', mensaje: `Se agregó «${parsed.data.nombre}».` });
    } catch (err) {
      await avisar({
        titulo: 'No se creó la zona',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    } finally {
      setEnviandoZona(false);
    }
  };

  const alternarZona = async (zona: ZonaDetalle) => {
    const siguiente = zona.estado === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
    const ok =
      siguiente === 'INACTIVO'
        ? await confirmar({
            titulo: 'Desactivar zona',
            mensaje: `«${zona.nombre}» no recibirá mesas nuevas mientras esté inactiva.`,
            confirmarTexto: 'Desactivar',
          })
        : true;
    if (!ok) return;
    try {
      await actualizarZona(zona.id, { estado: siguiente });
      invalidar([CLAVE_ZONAS]);
    } catch (err) {
      await avisar({
        titulo: 'No se actualizó',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    }
  };

  const abrirMesa = () => {
    const primerTipo = tiposQ.data?.[0]?.id ?? '';
    const primeraTarifa = tarifasQ.data?.find((t) => t.estado === 'ACTIVO')?.id ?? null;
    setMesaNueva({
      codigo: '',
      nombre: '',
      tipoMesaId: primerTipo,
      tarifaId: primeraTarifa,
      colorInsignia: '#0B0B0B',
    });
    setErroresMesa({});
    setDialogoMesa(true);
  };

  const guardarMesa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enviandoMesa) return;
    const parsed = crearMesaSchema.safeParse(mesaNueva);
    if (!parsed.success) {
      const mapa: Record<string, string> = {};
      for (const issue of parsed.error.issues) mapa[String(issue.path[0] ?? '_')] = issue.message;
      setErroresMesa(mapa);
      return;
    }
    setErroresMesa({});
    setEnviandoMesa(true);
    try {
      await crearMesa(parsed.data);
      setDialogoMesa(false);
      invalidar([CLAVE_MESAS, CLAVE_ZONAS, CLAVE_TIPOS_MESA]);
      await avisar({ titulo: 'Mesa creada', mensaje: 'La mesa ya figura en el salón.' });
    } catch (err) {
      if (err instanceof ErrorApiCliente && err.detalles) {
        const msg = Object.values(err.detalles).flat().join(' ') || err.message;
        await avisar({ titulo: 'Revisa los datos', mensaje: msg });
      } else {
        await avisar({
          titulo: 'No se creó la mesa',
          mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
        });
      }
    } finally {
      setEnviandoMesa(false);
    }
  };

  const guardarTipo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!borradorTipo || enviandoTipo) return;
    const parsed = crearTipoMesaSchema.safeParse({ nombre: borradorTipo.nombre, cobraTiempo: borradorTipo.cobraTiempo });
    if (!parsed.success) {
      setErrorTipo(parsed.error.issues[0]?.message ?? 'Revisa el nombre');
      return;
    }
    setEnviandoTipo(true);
    try {
      if (borradorTipo.id) await actualizarTipoMesa(borradorTipo.id, parsed.data);
      else await crearTipoMesa(parsed.data);
      setBorradorTipo(null);
      invalidar([CLAVE_TIPOS_MESA, CLAVE_MESAS]);
      await avisar({
        titulo: borradorTipo.id ? 'Tipo de mesa actualizado' : 'Tipo de mesa creado',
        mensaje: borradorTipo.id
          ? `«${parsed.data.nombre}» ya tiene los cambios.`
          : `Ya puedes elegir «${parsed.data.nombre}» al crear una mesa.`,
      });
    } catch (err) {
      await avisar({ titulo: 'No se guardó', mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.' });
    } finally {
      setEnviandoTipo(false);
    }
  };

  const alternarTipo = async (tipo: TipoMesaDetalle) => {
    const siguiente = tipo.estado === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
    if (siguiente === 'INACTIVO') {
      const ok = await confirmar({
        titulo: 'Desactivar tipo de mesa',
        mensaje:
          tipo.mesas > 0
            ? `Ya no podrás elegir «${tipo.nombre}» al crear mesas. Las ${tipo.mesas} mesas que lo usan siguen funcionando igual.`
            : `Ya no podrás elegir «${tipo.nombre}» al crear mesas.`,
        confirmarTexto: 'Desactivar',
      });
      if (!ok) return;
    }
    try {
      await actualizarTipoMesa(tipo.id, { estado: siguiente });
      invalidar([CLAVE_TIPOS_MESA]);
    } catch (err) {
      await avisar({ titulo: 'No se actualizó', mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.' });
    }
  };

  const cargando = zonasQ.isLoading || mesasQ.isLoading;
  const error = zonasQ.error ?? mesasQ.error;

  if (cargando) return <EstadoCarga />;
  if (error) {
    return (
      <EstadoError
        mensaje={error.message}
        onReintentar={() => {
          void zonasQ.refetch();
          void mesasQ.refetch();
        }}
      />
    );
  }

  const zonas = zonasQ.data ?? [];
  const mesas = mesasQ.data ?? [];
  const tipos = tiposGestionQ.data ?? [];
  const tiposActivos = tiposQ.data ?? [];
  const conteo: Record<Pestana, number> = { mesas: mesas.length, zonas: zonas.length, tipos: tipos.length };
  const actual = PESTANAS.find((p) => p.id === pestana)!;

  return (
    <MarcoAjustes
      titulo="Mesas, zonas y tipos"
      descripcion="Aquí se arma el salón: crea las zonas del local, los tipos de mesa que usas y luego cada mesa."
    >
      {/* Pestañas internas con su cantidad */}
      <div
        className="inline-flex max-w-full self-start overflow-hidden rounded-sm border border-[var(--linf)] bg-[var(--sup)]"
        role="tablist"
        aria-label="Mesas, zonas y tipos"
      >
        {PESTANAS.map((p) => {
          const activa = p.id === pestana;
          return (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={activa}
              className={[
                'flex min-h-[var(--control-h)] items-center gap-1.5 whitespace-nowrap border-l border-[var(--linf)] px-3 text-sm font-semibold first:border-l-0',
                activa ? 'bg-[var(--txt)] text-[var(--bg)]' : 'text-[var(--txt)] hover:bg-[var(--ele)]',
              ].join(' ')}
              onClick={() => setPestana(p.id)}
            >
              {p.titulo}
              <span className="font-[family-name:var(--fuente-cifras)] text-xs tabular-nums opacity-70">{conteo[p.id]}</span>
            </button>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-md border border-[var(--linf)] bg-[var(--sup)]" role="tabpanel">
        {/* Qué es esto y el botón para agregar, siempre arriba */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--lin)] px-3 py-2">
          <p className="min-w-0 flex-1 basis-64 text-sm text-[var(--sec)]">{actual.ayuda}</p>
          {pestana === 'mesas' ? (
            <Boton
              variante="primario"
              className="!min-h-[var(--control-h)]"
              onClick={abrirMesa}
              disabled={!tiposActivos.length}
              title={tiposActivos.length ? undefined : 'Primero crea un tipo de mesa'}
            >
              Nueva mesa
            </Boton>
          ) : pestana === 'tipos' && esDueno ? (
            <Boton
              variante="primario"
              className="!min-h-[var(--control-h)]"
              onClick={() => {
                setErrorTipo(undefined);
                setBorradorTipo({ id: null, nombre: '', cobraTiempo: true });
              }}
            >
              Nuevo tipo de mesa
            </Boton>
          ) : null}
        </div>

        {pestana === 'zonas' ? (
          <CamposCompactos>
            <form
              id={ID_ZONA_NUEVA}
              className="flex flex-col gap-2.5 border-b border-[var(--lin)] px-3 py-2.5 sm:flex-row sm:items-end"
              onSubmit={(e) => void crearZonaHandler(e)}
            >
              <div className="min-w-0 flex-1">
                <CampoTexto
                  etiqueta="Nombre de la zona nueva"
                  placeholder="Ej.: Terraza"
                  valor={nombreZona}
                  onCambio={setNombreZona}
                  mensajeError={erroresZona.nombre}
                  disabled={enviandoZona}
                />
              </div>
              <Boton
                type="submit"
                variante="primario"
                className="!min-h-[var(--control-h)]"
                disabled={enviandoZona}
                aria-busy={enviandoZona}
              >
                Agregar zona
              </Boton>
            </form>
          </CamposCompactos>
        ) : null}

        {pestana === 'mesas' ? (
          <ul className="divide-y divide-[var(--lin)]">
            {mesas.map((m) => (
              <li key={m.id} className="flex items-center gap-2.5 px-3 py-2">
                <Insignia numero={m.codigo} color={m.color_insignia} tamano="sm" />
                <div className="min-w-0 flex-1">
                  <p className="break-words font-semibold text-[var(--txt)]">{m.nombre}</p>
                  <p className="break-words text-sm text-[var(--sec)]">
                    {m.zona?.nombre ?? 'Sin zona'} · {m.tipo_mesa.nombre}
                    {m.tarifa ? ` · ${m.tarifa.nombre}` : m.tipo_mesa.cobra_tiempo ? ' · Sin tarifa' : ''} ·{' '}
                    {ESTADO_MESA[m.estado_fisico]}
                  </p>
                </div>
                <BotonIcono
                  icono="lapiz"
                  etiqueta={`Editar mesa ${m.nombre}`}
                  onClick={() => {
                    setMesaEditar(m);
                    setBorradorMesa({
                      nombre: m.nombre,
                      imagenId: m.imagen_id,
                      estadoFisico: m.estado_fisico,
                      version: m.version,
                    });
                    setVistaImagenMesa(null);
                    setErroresMesa({});
                  }}
                />
              </li>
            ))}
            {mesas.length === 0 ? (
              <li className="px-3 py-5 text-center text-sm text-[var(--sec)]">
                Aún no hay mesas. Pulsa «Nueva mesa» para crear la primera.
              </li>
            ) : null}
          </ul>
        ) : pestana === 'zonas' ? (
          <ul className="divide-y divide-[var(--lin)]">
            {zonas.map((z) => (
              <li key={z.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                <div className="min-w-0">
                  <p className="break-words font-semibold text-[var(--txt)]">{z.nombre}</p>
                  <p className="break-words text-sm text-[var(--sec)]">
                    {z.mesas} mesa{z.mesas === 1 ? '' : 's'} · {z.estado === 'ACTIVO' ? 'Activa' : 'Inactiva'}
                  </p>
                </div>
                <Boton
                  variante="secundario"
                  className="!min-h-[var(--control-h)]"
                  onClick={() => void alternarZona(z)}
                  aria-label={z.estado === 'ACTIVO' ? `Desactivar zona ${z.nombre}` : `Activar zona ${z.nombre}`}
                >
                  {z.estado === 'ACTIVO' ? 'Desactivar' : 'Activar'}
                </Boton>
              </li>
            ))}
            {zonas.length === 0 ? (
              <li className="px-3 py-5 text-center text-sm text-[var(--sec)]">Aún no hay zonas.</li>
            ) : null}
          </ul>
        ) : (
          <>
            {tiposGestionQ.isLoading ? (
              <p className="px-3 py-5 text-center text-sm text-[var(--sec)]" aria-busy="true">
                Cargando tipos…
              </p>
            ) : tiposGestionQ.error ? (
              <div className="flex flex-col items-center gap-2 px-3 py-5 text-center">
                <p className="text-sm text-[var(--sec)]">{tiposGestionQ.error.message}</p>
                <Boton onClick={() => void tiposGestionQ.refetch()}>Reintentar</Boton>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--lin)]">
                {tipos.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 break-words font-semibold text-[var(--txt)]">
                        {t.nombre}
                        <span className="rounded-xs border border-[var(--linf)] px-1.5 py-0.5 text-xs font-medium text-[var(--sec)]">
                          {t.cobraTiempo ? 'Cobra tiempo' : 'Solo consumo'}
                        </span>
                      </p>
                      <p className="text-sm text-[var(--sec)]">
                        {t.mesas} mesa{t.mesas === 1 ? '' : 's'} en el negocio · {t.estado === 'ACTIVO' ? 'Activo' : 'Inactivo'}
                      </p>
                    </div>
                    {esDueno ? (
                      <span className="flex items-center gap-1">
                        <BotonIcono
                          icono="lapiz"
                          etiqueta={`Editar tipo ${t.nombre}`}
                          onClick={() => {
                            setErrorTipo(undefined);
                            setBorradorTipo({ id: t.id, nombre: t.nombre, cobraTiempo: t.cobraTiempo });
                          }}
                        />
                        <Boton
                          variante="secundario"
                          className="!min-h-[var(--control-h)]"
                          onClick={() => void alternarTipo(t)}
                          aria-label={t.estado === 'ACTIVO' ? `Desactivar tipo ${t.nombre}` : `Activar tipo ${t.nombre}`}
                        >
                          {t.estado === 'ACTIVO' ? 'Desactivar' : 'Activar'}
                        </Boton>
                      </span>
                    ) : null}
                  </li>
                ))}
                {tipos.length === 0 ? (
                  <li className="px-3 py-5 text-center text-sm text-[var(--sec)]">Aún no hay tipos de mesa.</li>
                ) : null}
              </ul>
            )}
            {!esDueno ? (
              <p className="border-t border-[var(--lin)] px-3 py-2 text-xs text-[var(--sec)]">
                Los tipos de mesa se comparten entre sucursales: solo el dueño puede crearlos o cambiarlos.
              </p>
            ) : null}
          </>
        )}
      </div>

      <Dialogo
        abierto={borradorTipo != null}
        titulo={borradorTipo?.id ? 'Editar tipo de mesa' : 'Nuevo tipo de mesa'}
        mensaje="Vale para todas las sucursales del negocio."
        onCerrar={() => {
          if (!enviandoTipo) setBorradorTipo(null);
        }}
        acciones={
          <>
            <Boton variante="fantasma" disabled={enviandoTipo} onClick={() => setBorradorTipo(null)}>
              Cancelar
            </Boton>
            <Boton type="submit" form={ID_TIPO} variante="primario" disabled={enviandoTipo} aria-busy={enviandoTipo}>
              {borradorTipo?.id ? 'Guardar' : 'Crear'}
            </Boton>
          </>
        }
      >
        {borradorTipo ? (
          <form id={ID_TIPO} noValidate className="flex flex-col gap-3" onSubmit={(e) => void guardarTipo(e)}>
            <CampoTexto
              etiqueta="Nombre"
              placeholder="Ej.: Pool, Snooker, Carambola, Consumo"
              valor={borradorTipo.nombre}
              disabled={enviandoTipo}
              mensajeError={errorTipo}
              onCambio={(v) => {
                setBorradorTipo((p) => (p ? { ...p, nombre: v } : p));
                setErrorTipo(undefined);
              }}
            />
            <fieldset className="flex flex-col gap-1.5 border-0 p-0">
              <legend className="etiqueta-campo mb-1">¿Cómo se cobra?</legend>
              {(
                [
                  [true, 'Por tiempo, con reloj', 'Para mesas de juego: Pool, Snooker, Carambola…'],
                  [false, 'Solo lo que se consume', 'Mesas para comer o beber, sin reloj.'],
                ] as const
              ).map(([valor, titulo, detalle]) => {
                const elegido = borradorTipo.cobraTiempo === valor;
                return (
                  <label
                    key={String(valor)}
                    className={[
                      'flex min-h-[var(--control-h)] cursor-pointer items-start gap-2.5 rounded-sm border px-3 py-2',
                      elegido ? 'border-[var(--txt)] bg-[var(--ele)]' : 'border-[var(--linf)]',
                    ].join(' ')}
                  >
                    <input
                      type="radio"
                      name="cobra-tiempo"
                      className="mt-1 accent-[var(--accion)]"
                      checked={elegido}
                      disabled={enviandoTipo}
                      onChange={() => setBorradorTipo((p) => (p ? { ...p, cobraTiempo: valor } : p))}
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{titulo}</span>
                      <span className="block text-xs text-[var(--sec)]">{detalle}</span>
                    </span>
                  </label>
                );
              })}
            </fieldset>
            {borradorTipo.id ? (
              <p className="text-xs text-[var(--sec)]">
                Cambiar cómo se cobra solo se puede con todas las mesas de este tipo libres.
              </p>
            ) : null}
          </form>
        ) : null}
      </Dialogo>

      <Dialogo
        abierto={mesaEditar != null}
        titulo="Editar mesa"
        mensaje={mesaEditar ? `${mesaEditar.codigo} · versión ${mesaEditar.version}` : ''}
        onCerrar={() => setMesaEditar(null)}
        amplio
        acciones={
          <>
            <Boton variante="fantasma" onClick={() => setMesaEditar(null)}>
              Cancelar
            </Boton>
            <Boton
              type="submit"
              form={ID_MESA_EDITAR}
              variante="primario"
              disabled={enviandoEdicion}
              aria-busy={enviandoEdicion}
            >
              Guardar
            </Boton>
          </>
        }
      >
        {mesaEditar ? (
          <form
            id={ID_MESA_EDITAR}
            className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-[minmax(0,240px)_minmax(0,1fr)] [&>*]:min-w-0"
            onSubmit={(e) => {
              e.preventDefault();
              void (async () => {
                if (enviandoEdicion) return;
                const datos = {
                  ...borradorMesa,
                  version: mesaEditar.version,
                };
                const parsed = actualizarMesaSchema.safeParse(datos);
                if (!parsed.success) {
                  const mapa: Record<string, string> = {};
                  for (const issue of parsed.error.issues) mapa[String(issue.path[0] ?? '_')] = issue.message;
                  setErroresMesa(mapa);
                  return;
                }
                const estadoFisico = parsed.data.estadoFisico;
                if (
                  estadoFisico &&
                  estadoFisico !== 'ACTIVA' &&
                  estadoFisico !== mesaEditar.estado_fisico
                ) {
                  const ok = await confirmar({
                    titulo: `Cambiar estado de ${mesaEditar.nombre}`,
                    mensaje: `Al dejarla ${ESTADO_MESA[estadoFisico].toLowerCase()}, no se podrá abrir hasta volver a activarla. La mesa debe estar libre y su historial se conserva.`,
                    confirmarTexto: 'Cambiar estado',
                  });
                  if (!ok) return;
                }
                setEnviandoEdicion(true);
                try {
                  await actualizarMesa(mesaEditar.id, parsed.data);
                  invalidar([CLAVE_MESAS]);
                  await avisar({ titulo: 'Mesa actualizada', mensaje: 'Los cambios ya están en el salón.' });
                  setMesaEditar(null);
                } catch (err) {
                  await avisar({
                    titulo: 'No se guardó',
                    mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
                  });
                } finally {
                  setEnviandoEdicion(false);
                }
              })();
            }}
          >
            <SelectorImagen
              uso="mesa"
              imagenId={borradorMesa.imagenId}
              vistaPrevia={vistaImagenMesa}
              deshabilitado={enviandoEdicion}
              onCambio={(id, vista) => {
                setBorradorMesa((p) => ({ ...p, imagenId: id }));
                setVistaImagenMesa(vista);
              }}
            />
            <div className="grid gap-2.5 sm:grid-cols-2">
              <CampoTexto
                etiqueta="Nombre"
                valor={borradorMesa.nombre ?? ''}
                onCambio={(v) => setBorradorMesa((p) => ({ ...p, nombre: v }))}
                mensajeError={erroresMesa.nombre}
                disabled={enviandoEdicion}
              />
              <label htmlFor="estado-fisico-mesa" className="flex flex-col gap-1">
                <span className="etiqueta-campo">Estado físico</span>
                <select
                  id="estado-fisico-mesa"
                  className={CLASE_CONTROL_COMPACTO}
                  value={borradorMesa.estadoFisico ?? mesaEditar.estado_fisico}
                  disabled={enviandoEdicion}
                  onChange={(e) =>
                    setBorradorMesa((p) => ({
                      ...p,
                      estadoFisico: e.target.value as MesaAdministrada['estado_fisico'],
                    }))
                  }
                >
                  <option value="ACTIVA">Activa</option>
                  <option value="MANTENIMIENTO">En mantenimiento</option>
                  <option value="INACTIVA">Inactiva</option>
                </select>
              </label>
            </div>
          </form>
        ) : null}
      </Dialogo>

      <Dialogo
        abierto={dialogoMesa}
        titulo="Nueva mesa"
        mensaje="Se crea en la sucursal actual. ¿Falta una zona o un tipo? Créalos en sus pestañas."
        onCerrar={() => setDialogoMesa(false)}
        amplio
        acciones={
          <>
            <Boton variante="fantasma" onClick={() => setDialogoMesa(false)}>
              Cancelar
            </Boton>
            <Boton type="submit" form={ID_MESA_NUEVA} variante="primario" disabled={enviandoMesa} aria-busy={enviandoMesa}>
              Crear
            </Boton>
          </>
        }
      >
        <form id={ID_MESA_NUEVA} className="grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-12 [&>*]:min-w-0" onSubmit={(e) => void guardarMesa(e)}>
          <div className="sm:col-span-3">
            <CampoCodigo
              etiqueta="Código"
              valor={mesaNueva.codigo ?? ''}
              onCambio={(v) => setMesaNueva((p) => ({ ...p, codigo: v }))}
              mensajeError={erroresMesa.codigo}
              disabled={enviandoMesa}
            />
          </div>
          <div className="sm:col-span-5">
            <CampoTexto
              etiqueta="Nombre"
              valor={mesaNueva.nombre ?? ''}
              onCambio={(v) => setMesaNueva((p) => ({ ...p, nombre: v }))}
              mensajeError={erroresMesa.nombre}
              disabled={enviandoMesa}
            />
          </div>
          <label className="flex flex-col gap-0.5 text-sm sm:col-span-4">
            <span className="etiqueta-campo">Tipo de mesa</span>
            <select
              className={CLASE_CONTROL_COMPACTO}
              value={mesaNueva.tipoMesaId ?? ''}
              onChange={(e) => setMesaNueva((p) => ({ ...p, tipoMesaId: e.target.value }))}
            >
              {tiposActivos.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                  {t.cobraTiempo ? '' : ' (solo consumo)'}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-0.5 text-sm sm:col-span-4">
            <span className="etiqueta-campo">Zona</span>
            <select
              className={CLASE_CONTROL_COMPACTO}
              value={mesaNueva.zonaId ?? ''}
              onChange={(e) => setMesaNueva((p) => ({ ...p, zonaId: e.target.value || null }))}
            >
              <option value="">Sin zona</option>
              {zonas.filter((z) => z.estado === 'ACTIVO').map((z) => (
                <option key={z.id} value={z.id}>
                  {z.nombre}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-0.5 text-sm sm:col-span-4">
            <span className="etiqueta-campo">Tarifa</span>
            <select
              className={CLASE_CONTROL_COMPACTO}
              value={mesaNueva.tarifaId ?? ''}
              onChange={(e) => setMesaNueva((p) => ({ ...p, tarifaId: e.target.value || null }))}
            >
              <option value="">Sin tarifa</option>
              {(tarifasQ.data ?? []).filter((t) => t.estado === 'ACTIVO').map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                </option>
              ))}
            </select>
          </label>
          <div className="sm:col-span-2">
            <CampoEntero
              etiqueta="Capacidad"
              valor={mesaNueva.capacidad != null ? String(mesaNueva.capacidad) : ''}
              onCambio={(v) =>
                setMesaNueva((p) => ({
                  ...p,
                  capacidad: v.trim() === '' ? null : Number(v) || null,
                }))
              }
            />
          </div>
          <div className="sm:col-span-2" title="Color de insignia en formato #RRGGBB">
            <CampoTexto
              etiqueta="Color (#)"
              valor={mesaNueva.colorInsignia ?? ''}
              onCambio={(v) => setMesaNueva((p) => ({ ...p, colorInsignia: v }))}
            />
          </div>
        </form>
      </Dialogo>
    </MarcoAjustes>
  );
}
