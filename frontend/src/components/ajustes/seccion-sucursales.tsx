'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState, type FormEvent } from 'react';
import {
  datosSucursalSchema,
  type DatosSucursal,
  type ResumenSucursal,
} from '@taco/shared';
import { aplicarCambioDeSucursal } from '@/components/layout/selector-sucursal';
import { useSesion } from '@/components/providers/contexto-sesion';
import { Boton } from '@/components/ui/boton';
import { Campo } from '@/components/ui/campo';
import { CampoTexto } from '@/components/ui/campos';
import { avisar, confirmar, Dialogo } from '@/components/ui/dialogo';
import { Icono } from '@/components/ui/icono';
import { ErrorApiCliente } from '@/services/api';
import {
  actualizarDatosSucursal,
  crearSucursal,
  desactivarSucursal,
  listarSucursales,
} from '@/services/sucursales.service';
import { formatoBs } from '@/utils/formato';
import { EstadoCarga, EstadoError, MarcoAjustes } from './estado-carga';

const CLAVE_LISTADO = ['ajustes', 'sucursales', 'listado'] as const;
const ID_FORMULARIO = 'form-sucursal-nueva';

const VACIO: DatosSucursal = {
  codigo: '',
  nombre: '',
  direccion: null,
  ciudad: null,
  telefono: null,
};

type ModoDialogo = { tipo: 'crear' } | { tipo: 'editar'; sucursal: ResumenSucursal };

export function SeccionSucursales() {
  const { usuario } = useSesion();
  const router = useRouter();
  const queryClient = useQueryClient();
  const consulta = useQuery({ queryKey: CLAVE_LISTADO, queryFn: listarSucursales });
  const [modo, setModo] = useState<ModoDialogo | null>(null);
  const [entrandoId, setEntrandoId] = useState<string | null>(null);
  const actualId = usuario.sucursal?.id ?? '';

  const refrescar = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: CLAVE_LISTADO }),
      queryClient.invalidateQueries({ queryKey: ['auth', 'yo'] }),
    ]);
  };

  const entrar = async (id: string) => {
    if (entrandoId) return;
    setEntrandoId(id);
    try {
      if (id !== actualId) await aplicarCambioDeSucursal(queryClient, id);
      router.push('/salon');
    } catch (err) {
      await avisar({
        titulo: 'No se cambió de sucursal',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
      setEntrandoId(null);
    }
  };

  if (consulta.isLoading) return <EstadoCarga />;
  if (consulta.error) {
    return <EstadoError mensaje={consulta.error.message} onReintentar={() => void consulta.refetch()} />;
  }
  if (!consulta.data) return null;

  const { sucursales, totales } = consulta.data;

  return (
    <MarcoAjustes
      titulo="Sucursales"
      descripcion="Cada local tiene su caja, mesas, stock, usuarios y ticket."
    >
      <div className="grid grid-cols-2 gap-3 [&>*]:min-w-0 xl:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
        <Indicador etiqueta="Ventas hoy" valor={formatoBs(totales.ventasHoy)} />
        <Indicador etiqueta="Mesas en uso" valor={`${totales.mesasEnUso} de ${totales.mesasTotal}`} />
        <Indicador etiqueta="Por cobrar" valor={formatoBs(totales.porCobrar)} acento />
        <Indicador etiqueta="Cajas abiertas" valor={`${totales.cajasAbiertas} de ${totales.sucursales}`} />
        <Boton
          variante="primario"
          className="col-span-2 w-full xl:col-span-1 xl:w-auto xl:self-stretch"
          onClick={() => setModo({ tipo: 'crear' })}
        >
          <Icono nombre="mas" tamano={18} />
          Nueva sucursal
        </Boton>
      </div>

      {sucursales.length === 0 ? (
        <p className="border border-[var(--linf)] bg-[var(--sup)] px-4 py-8 text-center text-sm text-[var(--sec)]">
          No hay sucursales activas.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
          {sucursales.map((s) => (
            <li key={s.id}>
              <TarjetaSucursal
                sucursal={s}
                entrando={entrandoId === s.id}
                onEntrar={() => void entrar(s.id)}
                onAjustes={() => setModo({ tipo: 'editar', sucursal: s })}
              />
            </li>
          ))}
        </ul>
      )}

      <p className="border border-[var(--linf)] bg-[var(--sup)] px-4 py-3 text-sm text-[var(--sec)]">
        Cada sucursal es independiente: caja, mesas, tarifas, stock, usuarios y ticket.
      </p>

      {modo ? (
        <DialogoSucursal
          modo={modo}
          puedeDesactivar={sucursales.length > 1}
          onCerrar={() => setModo(null)}
          onGuardada={async () => {
            setModo(null);
            await refrescar();
          }}
          onDesactivada={async (id) => {
            setModo(null);
            const otra = sucursales.find((s) => s.id !== id);
            if (id === actualId && otra) {
              await aplicarCambioDeSucursal(queryClient, otra.id);
              await avisar({
                titulo: 'Sucursal desactivada',
                mensaje: `Ahora estás en ${otra.nombre}. El historial de la otra se conserva.`,
              });
            }
            await refrescar();
          }}
        />
      ) : null}
    </MarcoAjustes>
  );
}

function Indicador({ etiqueta, valor, acento = false }: { etiqueta: string; valor: string; acento?: boolean }) {
  return (
    <div className="flex min-h-[4.5rem] min-w-0 flex-col justify-between border border-[var(--linf)] bg-[var(--sup)] px-3 py-3">
      <p className="etiqueta texto-secundario">{etiqueta}</p>
      <p className={['cifras-lg mt-2 break-words', acento ? 'text-[var(--neon)]' : 'text-[var(--txt)]'].join(' ')}>{valor}</p>
    </div>
  );
}

function TarjetaSucursal({
  sucursal,
  entrando,
  onEntrar,
  onAjustes,
}: {
  sucursal: ResumenSucursal;
  entrando: boolean;
  onEntrar: () => void;
  onAjustes: () => void;
}) {
  const lugar = sucursal.direccion || sucursal.ciudad || 'Sin dirección';
  return (
    <article className="flex h-full min-w-0 flex-col gap-4 border border-[var(--linf)] bg-[var(--sup)] p-4">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="titulo-md truncate">{sucursal.nombre}</h3>
          <p className="mt-1 truncate text-sm text-[var(--sec)]">{lugar}</p>
        </div>
        {sucursal.cajaAbierta ? (
          <span className="etiqueta shrink-0 border border-[var(--libre)] px-2 py-1 text-[var(--libre)]">Caja abierta</span>
        ) : (
          <span className="etiqueta shrink-0 border border-[var(--linf)] px-2 py-1 text-[var(--sec)]">Caja cerrada</span>
        )}
      </header>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        <Dato etiqueta="Ventas hoy" valor={formatoBs(sucursal.ventasHoy)} />
        <Dato etiqueta="Mesas en uso" valor={`${sucursal.mesasEnUso} de ${sucursal.mesasTotal}`} />
        <Dato etiqueta="En caja" valor={formatoBs(sucursal.efectivoEnCaja)} />
        <Dato etiqueta="Por cobrar" valor={formatoBs(sucursal.porCobrar)} acento={sucursal.porCobrar > 0} />
      </dl>

      <p className="truncate text-sm text-[var(--sec)]">
        {sucursal.cajaAbierta
          ? `Caja ${sucursal.cajaAbierta.codigo} · ${sucursal.cajaAbierta.cajero}`
          : 'Sin turno abierto'}
      </p>

      <div className="mt-auto flex flex-wrap gap-2">
        <Boton variante="primario" className="min-w-[8rem] flex-1" disabled={entrando} aria-busy={entrando} onClick={onEntrar}>
          Entrar
        </Boton>
        <Boton variante="secundario" className="min-w-[8rem] flex-1" onClick={onAjustes}>
          <Icono nombre="ajustes" tamano={16} />
          Ajustes
        </Boton>
      </div>
    </article>
  );
}

function Dato({ etiqueta, valor, acento = false }: { etiqueta: string; valor: string; acento?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="etiqueta texto-secundario">{etiqueta}</dt>
      <dd className={['cifras-md mt-1 truncate', acento ? 'text-[var(--neon)]' : ''].join(' ')}>{valor}</dd>
    </div>
  );
}

function DialogoSucursal({
  modo,
  puedeDesactivar,
  onCerrar,
  onGuardada,
  onDesactivada,
}: {
  modo: ModoDialogo;
  puedeDesactivar: boolean;
  onCerrar: () => void;
  onGuardada: () => Promise<void>;
  onDesactivada: (id: string) => Promise<void>;
}) {
  const tituloId = useId();
  const esEdicion = modo.tipo === 'editar';
  const inicial: DatosSucursal = esEdicion
    ? {
        codigo: modo.sucursal.codigo,
        nombre: modo.sucursal.nombre,
        direccion: modo.sucursal.direccion,
        ciudad: modo.sucursal.ciudad,
        telefono: modo.sucursal.telefono,
      }
    : VACIO;
  const [datos, setDatos] = useState<DatosSucursal>(inicial);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  const enCurso = useRef(false);

  const cambiar = <K extends keyof DatosSucursal>(clave: K, valor: DatosSucursal[K]) => {
    setDatos((prev) => ({ ...prev, [clave]: valor }));
    setErrores((prev) => {
      const resto = { ...prev };
      delete resto[clave];
      return resto;
    });
  };

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (enCurso.current) return;
    const parsed = datosSucursalSchema.safeParse(datos);
    if (!parsed.success) {
      const mapa: Record<string, string> = {};
      for (const issue of parsed.error.issues) mapa[String(issue.path[0] ?? '_')] = issue.message;
      setErrores(mapa);
      return;
    }
    enCurso.current = true;
    setEnviando(true);
    try {
      if (esEdicion) await actualizarDatosSucursal(modo.sucursal.id, parsed.data);
      else await crearSucursal(parsed.data);
      await onGuardada();
    } catch (err) {
      if (err instanceof ErrorApiCliente && err.detalles) {
        const mapa: Record<string, string> = {};
        for (const [k, lista] of Object.entries(err.detalles)) mapa[k] = lista[0] ?? 'Dato no válido';
        setErrores(mapa);
      } else {
        await avisar({
          titulo: esEdicion ? 'No se guardó' : 'No se creó la sucursal',
          mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
        });
      }
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  };

  const desactivar = async () => {
    if (!esEdicion || enCurso.current) return;
    const ok = await confirmar({
      titulo: 'Desactivar sucursal',
      mensaje: `«${modo.sucursal.nombre}» dejará de operar. No se borra el historial.`,
      confirmarTexto: 'Desactivar',
    });
    if (!ok) return;
    enCurso.current = true;
    setEnviando(true);
    try {
      await desactivarSucursal(modo.sucursal.id);
      await onDesactivada(modo.sucursal.id);
    } catch (err) {
      await avisar({
        titulo: 'No se desactivó',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  };

  return (
    <Dialogo
      abierto
      amplio
      titulo={esEdicion ? `Ajustes de ${modo.sucursal.nombre}` : 'Nueva sucursal'}
      mensaje={
        esEdicion
          ? 'Código, nombre y contacto de este local.'
          : 'Empieza con caja de mostrador, zona General y corte de jornada a las 06:00.'
      }
      onCerrar={() => {
        if (!enCurso.current) onCerrar();
      }}
      acciones={
        <>
          {esEdicion && puedeDesactivar ? (
            <Boton variante="fantasma" className="mr-auto text-[var(--ocupada)]" disabled={enviando} onClick={() => void desactivar()}>
              Desactivar
            </Boton>
          ) : null}
          <Boton variante="fantasma" disabled={enviando} onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" form={ID_FORMULARIO} variante="primario" disabled={enviando} aria-busy={enviando}>
            {esEdicion ? 'Guardar' : 'Crear sucursal'}
          </Boton>
        </>
      }
    >
      <form id={ID_FORMULARIO} noValidate className="grid grid-cols-1 gap-2.5 sm:grid-cols-12" onSubmit={(e) => void guardar(e)}>
        <div className="sm:col-span-2">
          <CampoCodigoSucursal
            id={`${tituloId}-codigo`}
            valor={datos.codigo}
            disabled={enviando}
            mensajeError={errores.codigo}
            onCambio={(v) => cambiar('codigo', v)}
          />
        </div>
        <div className="sm:col-span-6">
          <CampoTexto
            etiqueta="Nombre"
            valor={datos.nombre}
            disabled={enviando}
            mensajeError={errores.nombre}
            onCambio={(v) => cambiar('nombre', v)}
          />
        </div>
        <div className="sm:col-span-4">
          <Campo
            etiqueta="Teléfono"
            value={datos.telefono ?? ''}
            disabled={enviando}
            mensajeError={errores.telefono}
            inputMode="tel"
            autoComplete="tel"
            maxLength={30}
            onChange={(e) => cambiar('telefono', e.target.value.replace(/[^0-9 ()+-]/g, '').slice(0, 30))}
          />
        </div>
        <div className="sm:col-span-8">
          <CampoTexto
            etiqueta="Dirección"
            variante="textoLibre"
            maxLength={200}
            valor={datos.direccion ?? ''}
            disabled={enviando}
            mensajeError={errores.direccion}
            onCambio={(v) => cambiar('direccion', v)}
          />
        </div>
        <div className="sm:col-span-4">
          <CampoTexto
            etiqueta="Ciudad"
            valor={datos.ciudad ?? ''}
            disabled={enviando}
            mensajeError={errores.ciudad}
            onCambio={(v) => cambiar('ciudad', v)}
          />
        </div>
      </form>
    </Dialogo>
  );
}

function CampoCodigoSucursal({
  id,
  valor,
  onCambio,
  mensajeError,
  disabled,
}: {
  id: string;
  valor: string;
  onCambio: (v: string) => void;
  mensajeError?: string;
  disabled?: boolean;
}) {
  return (
    <Campo
      id={id}
      etiqueta="Código"
      value={valor}
      disabled={disabled}
      mensajeError={mensajeError}
      autoCapitalize="characters"
      maxLength={5}
      onChange={(e) => onCambio(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5))}
    />
  );
}
