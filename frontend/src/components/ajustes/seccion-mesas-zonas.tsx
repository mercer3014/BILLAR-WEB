'use client';

import { useMemo, useState } from 'react';
import {
  actualizarMesaSchema,
  crearMesaSchema,
  crearZonaSchema,
  type ActualizarMesa,
  type CrearMesa,
  type MesaAdministrada,
  type ZonaDetalle,
} from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { BotonIcono } from '@/components/ui/boton-icono';
import { CLASE_CONTROL_COMPACTO, CamposCompactos } from '@/components/ui/campo';
import { CampoCodigo, CampoEntero, CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar, confirmar } from '@/components/ui/dialogo';
import { Insignia } from '@/components/ui/insignia';
import { SelectorImagen } from '@/components/ui/selector-imagen';
import {
  CLAVE_MESAS,
  CLAVE_ZONAS,
  useInvalidarAjustes,
  useMesasAdmin,
  useTarifas,
  useTiposMesa,
  useZonas,
} from '@/hooks/use-ajustes';
import { actualizarMesa, crearMesa } from '@/services/mesas.service';
import { actualizarZona, crearZona } from '@/services/zonas.service';
import { ErrorApiCliente } from '@/services/api';
import { EstadoCarga, EstadoError, MarcoAjustes } from './estado-carga';

const ID_ZONA_NUEVA = 'form-zona-nueva';
const ID_MESA_NUEVA = 'form-mesa-nueva';
const ID_MESA_EDITAR = 'form-mesa-editar';

export function SeccionMesasZonas() {
  const zonasQ = useZonas(true);
  const mesasQ = useMesasAdmin(true);
  const tiposQ = useTiposMesa(true);
  const tarifasQ = useTarifas(true);
  const invalidar = useInvalidarAjustes();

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

  const mesasPorZona = useMemo(() => {
    const mapa = new Map<string, MesaAdministrada[]>();
    for (const m of mesasQ.data ?? []) {
      const clave = m.zona?.id ?? '_sin';
      const lista = mapa.get(clave) ?? [];
      lista.push(m);
      mapa.set(clave, lista);
    }
    return mapa;
  }, [mesasQ.data]);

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
      invalidar([CLAVE_MESAS, CLAVE_ZONAS]);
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

  return (
    <MarcoAjustes titulo="Mesas y zonas" descripcion="Organiza el salón por zonas y administra las mesas.">
      <div className="flex flex-wrap gap-3">
        <Boton variante="primario" onClick={abrirMesa} disabled={!tiposQ.data?.length}>
          Nueva mesa
        </Boton>
      </div>

      <div className="border border-[var(--linf)] bg-[var(--sup)]">
        <h3 className="etiqueta texto-secundario border-b border-[var(--lin)] px-4 py-3">Zonas</h3>
        <ul className="divide-y divide-[var(--lin)]">
          {zonas.map((z) => (
            <li key={z.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="break-words font-semibold text-[var(--txt)]">{z.nombre}</p>
                <p className="break-words text-sm text-[var(--sec)]">
                  {z.mesas} mesa{z.mesas === 1 ? '' : 's'} · {z.estado === 'ACTIVO' ? 'Activa' : 'Inactiva'}
                </p>
              </div>
              <Boton
                variante="secundario"
                onClick={() => void alternarZona(z)}
                aria-label={z.estado === 'ACTIVO' ? `Desactivar zona ${z.nombre}` : `Activar zona ${z.nombre}`}
              >
                {z.estado === 'ACTIVO' ? 'Desactivar' : 'Activar'}
              </Boton>
            </li>
          ))}
          {zonas.length === 0 ? (
            <li className="px-4 py-6 text-center text-sm text-[var(--sec)]">Aún no hay zonas.</li>
          ) : null}
        </ul>
        <CamposCompactos>
          <form
            id={ID_ZONA_NUEVA}
            className="flex flex-col gap-2.5 border-t border-[var(--lin)] p-3 sm:flex-row sm:items-end"
            onSubmit={(e) => void crearZonaHandler(e)}
          >
            <div className="min-w-0 flex-1">
              <CampoTexto
                etiqueta="Nueva zona"
                valor={nombreZona}
                onCambio={setNombreZona}
                mensajeError={erroresZona.nombre}
                disabled={enviandoZona}
              />
            </div>
            <Boton
              type="submit"
              variante="secundario"
              className="!min-h-[40px] [@media(pointer:coarse)]:!min-h-[44px]"
              disabled={enviandoZona}
              aria-busy={enviandoZona}
            >
              Agregar zona
            </Boton>
          </form>
        </CamposCompactos>
      </div>

      <div className="border border-[var(--linf)] bg-[var(--sup)]">
        <h3 className="etiqueta texto-secundario border-b border-[var(--lin)] px-4 py-3">
          Mesas ({mesas.length})
        </h3>
        <ul className="divide-y divide-[var(--lin)]">
          {mesas.filter((m) => ['POOL', 'SNOOKER', 'CARAMBOLA', 'CONSUMO'].includes(m.tipo_mesa.codigo)).map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <Insignia numero={m.codigo} color={m.color_insignia} tamano="sm" />
              <div className="min-w-0 flex-1">
                <p className="break-words font-semibold text-[var(--txt)]">{m.nombre}</p>
                <p className="break-words text-sm text-[var(--sec)]">
                  {m.zona?.nombre ?? 'Sin zona'} · {m.tipo_mesa.nombre}
                  {m.tarifa ? ` · ${m.tarifa.nombre}` : ''} · {m.estado_fisico}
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
                    version: m.version,
                  });
                  setVistaImagenMesa(null);
                  setErroresMesa({});
                }}
              />
            </li>
          ))}
          {mesas.length === 0 ? (
            <li className="px-4 py-6 text-center text-sm text-[var(--sec)]">No hay mesas registradas.</li>
          ) : null}
        </ul>
      </div>

      {zonas.map((z) => {
        const lista = mesasPorZona.get(z.id);
        if (!lista?.length) return null;
        return (
          <p key={z.id} className="sr-only">
            {z.nombre}: {lista.length} mesas
          </p>
        );
      })}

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
            className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,240px)_minmax(0,1fr)] [&>*]:min-w-0"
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
            <div className="grid gap-3 sm:grid-cols-2">
              <CampoTexto
                etiqueta="Nombre"
                valor={borradorMesa.nombre ?? ''}
                onCambio={(v) => setBorradorMesa((p) => ({ ...p, nombre: v }))}
                mensajeError={erroresMesa.nombre}
                disabled={enviandoEdicion}
              />
            </div>
          </form>
        ) : null}
      </Dialogo>

      <Dialogo
        abierto={dialogoMesa}
        titulo="Nueva mesa"
        mensaje="Los datos se aplican a la sucursal actual."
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
            <span className="etiqueta texto-secundario text-xs leading-tight">Tipo de mesa</span>
            <select
              className={CLASE_CONTROL_COMPACTO}
              value={mesaNueva.tipoMesaId ?? ''}
              onChange={(e) => setMesaNueva((p) => ({ ...p, tipoMesaId: e.target.value }))}
            >
              {(tiposQ.data ?? []).filter((t) => ['POOL', 'SNOOKER', 'CARAMBOLA', 'CONSUMO'].includes(t.codigo)).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-0.5 text-sm sm:col-span-4">
            <span className="etiqueta texto-secundario text-xs leading-tight">Zona</span>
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
            <span className="etiqueta texto-secundario text-xs leading-tight">Tarifa</span>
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