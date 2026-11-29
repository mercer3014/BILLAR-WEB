'use client';

import { useId, useMemo, useState } from 'react';
import { actualizarSucursalSchema, type ActualizarSucursal, type SucursalDetalle } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { CampoCodigo, CampoEntero, CampoMonto, CampoTelefono, CampoTexto } from '@/components/ui/campos';
import { avisar } from '@/components/ui/dialogo';
import {
  CLAVE_SUCURSAL,
  useFotosSucursal,
  useInvalidarAjustes,
  useSucursalAjustes,
} from '@/hooks/use-ajustes';
import { actualizarSucursalActual } from '@/services/sucursales.service';
import { ErrorApiCliente } from '@/services/api';
import { EstadoCarga, EstadoError, MarcoAjustes } from './estado-carga';

function formularioDesde(d: SucursalDetalle): ActualizarSucursal {
  return {
    codigo: d.codigo,
    nombre: d.nombre,
    direccion: d.direccion,
    ciudad: d.ciudad,
    telefono: d.telefono,
    municipio: d.municipio,
    imagenId: d.imagenId,
    toleranciaArqueo: d.toleranciaArqueo,
    minutosCortesia: d.minutosCortesia,
    corteJornada: d.corteJornada,
  };
}

export function SeccionSucursal() {
  const consulta = useSucursalAjustes(true);
  const fotos = useFotosSucursal(consulta.isSuccess);
  const invalidar = useInvalidarAjustes();
  const [borrador, setBorrador] = useState<ActualizarSucursal | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [minutosCortesiaTxt, setMinutosCortesiaTxt] = useState<string | null>(null);
  const idCorteJornada = useId();

  const datos = useMemo(() => {
    if (!consulta.data) return null;
    return borrador ?? formularioDesde(consulta.data);
  }, [consulta.data, borrador]);

  const cambiar = <K extends keyof ActualizarSucursal>(clave: K, valor: ActualizarSucursal[K]) => {
    if (!consulta.data) return;
    const base = borrador ?? formularioDesde(consulta.data);
    setBorrador({ ...base, [clave]: valor });
    setErrores((prev) => {
      const resto = { ...prev };
      delete resto[clave as keyof typeof resto];
      return resto;
    });
  };

  const guardar = async () => {
    if (!datos || guardando) return;
    setGuardando(true);
    const parsed = actualizarSucursalSchema.safeParse(datos);
    if (!parsed.success) {
      const mapa: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const k = String(issue.path[0] ?? '_');
        mapa[k] = issue.message;
      }
      setErrores(mapa);
      setGuardando(false);
      return;
    }
    try {
      await actualizarSucursalActual(parsed.data);
      setBorrador(null);
      invalidar([CLAVE_SUCURSAL]);
      await avisar({ titulo: 'Sucursal actualizada', mensaje: 'Los cambios ya están guardados.' });
    } catch (err) {
      if (err instanceof ErrorApiCliente && err.detalles) {
        const mapa: Record<string, string> = {};
        for (const [k, lista] of Object.entries(err.detalles)) mapa[k] = lista[0] ?? 'Dato no válido';
        setErrores(mapa);
      } else {
        await avisar({
          titulo: 'No se guardó',
          mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
        });
      }
    } finally {
      setGuardando(false);
    }
  };

  if (consulta.isLoading) return <EstadoCarga />;
  if (consulta.error) {
    return (
      <EstadoError mensaje={consulta.error.message} onReintentar={() => void consulta.refetch()} />
    );
  }
  if (!datos || !consulta.data) return null;

  const sucursalActual = consulta.data;

  return (
    <MarcoAjustes
      titulo="Sucursal"
      descripcion="Datos y parámetros de la sucursal actual. Solo el propietario puede editarlos."
    >
      <form
        id="form-sucursal"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void guardar();
        }}
      >
      <div className="grid gap-4 border border-[var(--linf)] bg-[var(--sup)] p-4 lg:grid-cols-2 lg:p-5">
        <CampoCodigo etiqueta="Código" valor={datos.codigo} onCambio={(v) => cambiar('codigo', v)} mensajeError={errores.codigo} />
        <CampoTexto etiqueta="Nombre" valor={datos.nombre} onCambio={(v) => cambiar('nombre', v)} mensajeError={errores.nombre} />
        <CampoTexto etiqueta="Dirección" valor={datos.direccion ?? ''} onCambio={(v) => cambiar('direccion', v || null)} mensajeError={errores.direccion} />
        <CampoTexto etiqueta="Ciudad" valor={datos.ciudad ?? ''} onCambio={(v) => cambiar('ciudad', v || null)} mensajeError={errores.ciudad} />
        <CampoTexto etiqueta="Municipio" valor={datos.municipio ?? ''} onCambio={(v) => cambiar('municipio', v || null)} mensajeError={errores.municipio} />
        <CampoTelefono etiqueta="Teléfono" valor={datos.telefono ?? ''} onCambio={(v) => cambiar('telefono', v || null)} mensajeError={errores.telefono} />
        <CampoMonto etiqueta="Tolerancia de arqueo (Bs)" valor={datos.toleranciaArqueo} onCambio={(v) => cambiar('toleranciaArqueo', v ?? 0)} mensajeError={errores.toleranciaArqueo} />
        <CampoEntero
          etiqueta="Minutos de cortesía"
          valor={minutosCortesiaTxt ?? String(datos.minutosCortesia)}
          onCambio={(v) => {
            setMinutosCortesiaTxt(v);
            if (v.trim() !== '' && !Number.isNaN(Number(v))) cambiar('minutosCortesia', Number(v));
          }}
          mensajeError={errores.minutosCortesia}
        />
        <div className="flex flex-col gap-1.5">
          <label htmlFor={idCorteJornada} className="etiqueta texto-secundario">
            Corte de jornada
          </label>
          <input
            id={idCorteJornada}
            type="time"
            value={datos.corteJornada}
            disabled={guardando}
            onChange={(e) => cambiar('corteJornada', e.target.value)}
            aria-invalid={Boolean(errores.corteJornada)}
            aria-describedby={errores.corteJornada ? `${idCorteJornada}-error` : undefined}
            className={[
              'min-h-[44px] w-full border bg-[var(--bg)] px-3 text-sm text-[var(--txt)]',
              errores.corteJornada ? 'border-[var(--ocupada)]' : 'border-[var(--linf)]',
            ].join(' ')}
          />
          {errores.corteJornada ? (
            <p id={`${idCorteJornada}-error`} className="text-sm text-[var(--ocupada)]" role="alert">
              {errores.corteJornada}
            </p>
          ) : null}
        </div>
        <div className="lg:col-span-2">
          <p className="etiqueta texto-secundario mb-2">Foto de la sucursal</p>
          {sucursalActual.imagen ? (
            // eslint-disable-next-line @next/next/no-img-element -- ruta pública del servidor
            <img src={sucursalActual.imagen} alt="" className="max-h-40 border border-[var(--lin)] object-cover" />
          ) : (
            <p className="text-sm text-[var(--sec)]">Sin foto asignada.</p>
          )}
          {fotos.data && fotos.data.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Elegir foto de la sucursal">
              {fotos.data.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={datos.imagenId === f.id}
                  className={[
                    'min-h-[44px] border px-3 text-sm',
                    datos.imagenId === f.id
                      ? 'border-[var(--neon)] bg-[var(--ele)] text-[var(--txt)]'
                      : 'border-[var(--linf)] text-[var(--sec)]',
                  ].join(' ')}
                  onClick={() => cambiar('imagenId', f.id)}
                >
                  {f.nombre ?? 'Foto'}
                </button>
              ))}
              <button
                type="button"
                className="min-h-[44px] border border-[var(--linf)] px-3 text-sm text-[var(--sec)]"
                onClick={() => cambiar('imagenId', null)}
              >
                Quitar foto
              </button>
            </div>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-3">
        <Boton
          variante="fantasma"
          type="button"
          disabled={!borrador || guardando}
          onClick={() => {
            setBorrador(null);
            setMinutosCortesiaTxt(null);
            setErrores({});
          }}
        >
          Descartar
        </Boton>
        <Boton type="submit" form="form-sucursal" variante="primario" disabled={guardando} aria-busy={guardando}>
          {guardando ? 'Guardando…' : 'Guardar'}
        </Boton>
      </div>
      </form>
    </MarcoAjustes>
  );
}