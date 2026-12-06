'use client';

import { useId, useMemo, useState } from 'react';
import { actualizarSucursalSchema, type ActualizarSucursal, type SucursalDetalle } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { CLASE_CONTROL_COMPACTO, CamposCompactos } from '@/components/ui/campo';
import { CampoCodigo, CampoEntero, CampoMonto, CampoTelefono, CampoTexto } from '@/components/ui/campos';
import { avisar } from '@/components/ui/dialogo';
import { SelectorImagen } from '@/components/ui/selector-imagen';
import { CLAVE_SUCURSAL, useInvalidarAjustes, useSucursalAjustes } from '@/hooks/use-ajustes';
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
      <CamposCompactos>
        <form
          id="form-sucursal"
          noValidate
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void guardar();
          }}
        >
          <div className="grid min-w-0 grid-cols-1 gap-3 rounded-md border border-[var(--linf)] bg-[var(--sup)] p-3 sm:p-4 lg:grid-cols-[minmax(0,1fr)_210px] [&>*]:min-w-0">
            <div className="grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-12 [&>*]:min-w-0">
              <div className="sm:col-span-3">
                <CampoCodigo etiqueta="Código" valor={datos.codigo} onCambio={(v) => cambiar('codigo', v)} mensajeError={errores.codigo} />
              </div>
              <div className="sm:col-span-5">
                <CampoTexto etiqueta="Nombre" valor={datos.nombre} onCambio={(v) => cambiar('nombre', v)} mensajeError={errores.nombre} />
              </div>
              <div className="sm:col-span-4">
                <CampoTelefono etiqueta="Teléfono" valor={datos.telefono ?? ''} onCambio={(v) => cambiar('telefono', v || null)} mensajeError={errores.telefono} />
              </div>

              <div className="sm:col-span-6">
                <CampoTexto etiqueta="Dirección" valor={datos.direccion ?? ''} onCambio={(v) => cambiar('direccion', v || null)} mensajeError={errores.direccion} />
              </div>
              <div className="sm:col-span-3">
                <CampoTexto etiqueta="Ciudad" valor={datos.ciudad ?? ''} onCambio={(v) => cambiar('ciudad', v || null)} mensajeError={errores.ciudad} />
              </div>
              <div className="sm:col-span-3">
                <CampoTexto etiqueta="Municipio" valor={datos.municipio ?? ''} onCambio={(v) => cambiar('municipio', v || null)} mensajeError={errores.municipio} />
              </div>

              <div className="sm:col-span-4">
                <CampoMonto etiqueta="Tolerancia arqueo (Bs)" valor={datos.toleranciaArqueo} onCambio={(v) => cambiar('toleranciaArqueo', v ?? 0)} mensajeError={errores.toleranciaArqueo} />
              </div>
              <div className="sm:col-span-4">
                <CampoEntero
                  etiqueta="Minutos cortesía"
                  valor={minutosCortesiaTxt ?? String(datos.minutosCortesia)}
                  onCambio={(v) => {
                    setMinutosCortesiaTxt(v);
                    if (v.trim() !== '' && !Number.isNaN(Number(v))) cambiar('minutosCortesia', Number(v));
                  }}
                  mensajeError={errores.minutosCortesia}
                />
              </div>
              <div className="flex flex-col gap-0.5 sm:col-span-4">
                <label htmlFor={idCorteJornada} className="etiqueta texto-secundario text-xs leading-tight">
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
                    CLASE_CONTROL_COMPACTO,
                    errores.corteJornada ? 'border-[var(--ocupada)]' : '',
                  ].join(' ')}
                />
                {errores.corteJornada ? (
                  <p id={`${idCorteJornada}-error`} className="text-xs leading-tight text-[var(--ocupada)]" role="alert">
                    {errores.corteJornada}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="border-t border-[var(--lin)] pt-3 lg:border-l lg:border-t-0 lg:pl-3 lg:pt-0">
              <SelectorImagen
                uso="sucursal"
                etiqueta="Foto de la sucursal"
                imagenId={datos.imagenId}
                vistaPrevia={sucursalActual.imagenUrl ?? sucursalActual.imagen}
                deshabilitado={guardando}
                onCambio={(id) => cambiar('imagenId', id)}
              />
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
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
      </CamposCompactos>
    </MarcoAjustes>
  );
}