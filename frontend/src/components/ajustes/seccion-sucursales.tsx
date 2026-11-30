'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  datosSucursalSchema,
  type DatosSucursal,
  type ResumenSucursal,
  type SucursalDatos,
} from '@taco/shared';
import { aplicarCambioDeSucursal } from '@/components/layout/selector-sucursal';
import { useSesion } from '@/components/providers/contexto-sesion';
import { Boton } from '@/components/ui/boton';
import { BotonIcono } from '@/components/ui/boton-icono';
import { Campo } from '@/components/ui/campo';
import { CampoTexto } from '@/components/ui/campos';
import { avisar, confirmar, Dialogo } from '@/components/ui/dialogo';
import { Icono, type NombreIcono } from '@/components/ui/icono';
import { ErrorApiCliente } from '@/services/api';
import {
  actualizarDatosSucursal,
  crearSucursal,
  desactivarSucursal,
  listarSucursales,
} from '@/services/sucursales.service';
import { formatoBs } from '@/utils/formato';
import { EstadoCarga, EstadoError } from './estado-carga';

const CLAVE_LISTADO = ['ajustes', 'sucursales', 'listado'] as const;
const ID_FORMULARIO = 'form-sucursal';
const ID_FORMULARIO_NUEVA = 'form-sucursal-nueva';

const VACIO: DatosSucursal = {
  codigo: '',
  nombre: '',
  direccion: null,
  ciudad: null,
  telefono: null,
};

type ModoDialogo = { tipo: 'editar'; sucursal: ResumenSucursal };

/**
 * Directorio de sucursales (como el directorio de empresas de YoContador): buscador, tabla en
 * escritorio y fichas en el teléfono, acciones con íconos y un asistente por pasos para crear.
 */
export function SeccionSucursales() {
  const { usuario } = useSesion();
  const router = useRouter();
  const queryClient = useQueryClient();
  const consulta = useQuery({ queryKey: CLAVE_LISTADO, queryFn: listarSucursales });
  const [modo, setModo] = useState<ModoDialogo | null>(null);
  const [creando, setCreando] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [entrandoId, setEntrandoId] = useState<string | null>(null);
  const actualId = usuario.sucursal?.id ?? '';

  const sucursales = useMemo(() => consulta.data?.sucursales ?? [], [consulta.data]);
  const filtradas = useMemo(() => {
    const t = busqueda.trim().toLowerCase();
    if (!t) return sucursales;
    return sucursales.filter((s) =>
      [s.nombre, s.codigo, s.ciudad ?? '', s.direccion ?? '', s.telefono ?? ''].some((v) => v.toLowerCase().includes(t)),
    );
  }, [sucursales, busqueda]);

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

  const desactivar = async (s: ResumenSucursal) => {
    if (sucursales.length <= 1) {
      await avisar({
        titulo: 'No se puede desactivar',
        mensaje: 'Es la única sucursal activa. Crea otra antes de desactivar esta.',
        variante: 'advertencia',
      });
      return;
    }
    const ok = await confirmar({
      titulo: '¿Desactivar esta sucursal?',
      mensaje: `«${s.nombre}» dejará de operar y no aparecerá para ningún usuario. Sus ventas, caja y mesas se conservan en el historial.`,
      confirmarTexto: 'Desactivar sucursal',
    });
    if (!ok) return;
    try {
      await desactivarSucursal(s.id);
      await refrescar();
      const otra = sucursales.find((x) => x.id !== s.id);
      if (s.id === actualId && otra) {
        await aplicarCambioDeSucursal(queryClient, otra.id);
        await refrescar();
        await avisar({
          titulo: 'Sucursal desactivada',
          mensaje: `Ahora estás en ${otra.nombre}. El historial de la otra se conserva.`,
        });
      } else {
        await avisar({ titulo: 'Sucursal desactivada', mensaje: `«${s.nombre}» ya no está activa.` });
      }
    } catch (err) {
      await avisar({ titulo: 'No se desactivó', mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.' });
    }
  };

  if (consulta.isLoading) return <EstadoCarga />;
  if (consulta.error) {
    return <EstadoError mensaje={consulta.error.message} onReintentar={() => void consulta.refetch()} />;
  }
  if (!consulta.data) return null;

  const { totales } = consulta.data;

  return (
    <section className="flex min-w-0 flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="titulo-md">Directorio de sucursales</h2>
          <p className="mt-1 text-sm text-[var(--sec)]">
            Cada local tiene su caja, mesas, tarifas, stock, usuarios y ticket.
          </p>
        </div>
        <Boton variante="primario" onClick={() => setCreando(true)}>
          <Icono nombre="mas" tamano={18} />
          Nueva sucursal
        </Boton>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full sm:w-80">
          <CampoTexto
            etiqueta="Buscar por nombre, código o ciudad"
            buscador
            valor={busqueda}
            onCambio={setBusqueda}
            autoComplete="off"
          />
        </div>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[var(--sec)]">
          <span>
            <strong className="tabular-nums text-[var(--txt)]">{totales.sucursales}</strong>{' '}
            {totales.sucursales === 1 ? 'sucursal activa' : 'sucursales activas'}
          </span>
          <span>
            Hoy <strong className="tabular-nums text-[var(--txt)]">{formatoBs(totales.ventasHoy)}</strong>
          </span>
          <span>
            Mesas <strong className="tabular-nums text-[var(--txt)]">{totales.mesasEnUso}/{totales.mesasTotal}</strong>
          </span>
          {totales.porCobrar > 0 ? (
            <span>
              Por cobrar <strong className="tabular-nums text-[var(--neon)]">{formatoBs(totales.porCobrar)}</strong>
            </span>
          ) : null}
        </p>
      </div>

      <div className="rounded-[var(--radio-dialogo)] border border-[var(--linf)] bg-[var(--sup)]">
        {/* Escritorio: tabla */}
        <div className="hidden xl:block">
          <table className="w-full text-left text-sm [&_td]:whitespace-nowrap [&_th]:whitespace-nowrap">
            <thead className="border-b border-[var(--lin)] bg-[var(--ele)] text-xs font-semibold text-[var(--sec)]">
              <tr>
                <th className="w-12 px-3 py-2.5">#</th>
                <th className="px-3 py-2.5">Sucursal</th>
                <th className="px-3 py-2.5">Código</th>
                <th className="px-3 py-2.5">Ciudad</th>
                <th className="px-3 py-2.5 text-right">Mesas</th>
                <th className="px-3 py-2.5 text-right">Ventas hoy</th>
                <th className="px-3 py-2.5">Caja</th>
                <th className="px-3 py-2.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--lin)]">
              {filtradas.map((s, i) => (
                <tr key={s.id} className="transition-colors duration-150 hover:bg-[var(--ele)]">
                  <td className="px-3 py-3 tabular-nums text-[var(--sec)]">{i + 1}</td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2">
                      <strong className="font-semibold">{s.nombre}</strong>
                      {s.id === actualId ? <MarcaActual /> : null}
                    </div>
                    <p className="mt-0.5 max-w-[18rem] truncate text-xs text-[var(--sec)]" title={s.direccion ?? undefined}>
                      {[s.direccion, s.telefono].filter(Boolean).join(' · ') || 'Sin dirección ni teléfono'}
                    </p>
                  </td>
                  <td className="px-3 py-3 font-mono text-[var(--sec)]">{s.codigo}</td>
                  <td className="px-3 py-3 text-[var(--sec)]">{s.ciudad ?? 'Sin ciudad'}</td>
                  <td className="px-3 py-3 text-right tabular-nums text-[var(--sec)]">
                    {s.mesasEnUso}/{s.mesasTotal}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{formatoBs(s.ventasHoy)}</td>
                  <td className="px-3 py-3">
                    <EstadoCaja sucursal={s} />
                  </td>
                  <td className="px-3 py-2">
                    <Acciones
                      sucursal={s}
                      entrando={entrandoId === s.id}
                      onEntrar={() => void entrar(s.id)}
                      onEditar={() => setModo({ tipo: 'editar', sucursal: s })}
                      onDesactivar={() => void desactivar(s)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Teléfono y tablet: fichas */}
        <ul className="divide-y divide-[var(--lin)] xl:hidden">
          {filtradas.map((s) => (
            <li key={s.id} className="flex flex-col gap-3 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="truncate">{s.nombre}</strong>
                    {s.id === actualId ? <MarcaActual /> : null}
                  </div>
                  <p className="mt-1 text-xs text-[var(--sec)]">
                    {s.codigo} · {s.ciudad ?? 'Sin ciudad'}
                    {s.telefono ? ` · ${s.telefono}` : ''}
                  </p>
                  {s.direccion ? <p className="mt-0.5 truncate text-xs text-[var(--sec)]">{s.direccion}</p> : null}
                </div>
                <EstadoCaja sucursal={s} />
              </div>
              <p className="flex flex-wrap gap-x-4 text-sm text-[var(--sec)]">
                <span>
                  Hoy <strong className="tabular-nums text-[var(--txt)]">{formatoBs(s.ventasHoy)}</strong>
                </span>
                <span>
                  Mesas <strong className="tabular-nums text-[var(--txt)]">{s.mesasEnUso}/{s.mesasTotal}</strong>
                </span>
              </p>
              <Acciones
                sucursal={s}
                entrando={entrandoId === s.id}
                onEntrar={() => void entrar(s.id)}
                onEditar={() => setModo({ tipo: 'editar', sucursal: s })}
                onDesactivar={() => void desactivar(s)}
              />
            </li>
          ))}
        </ul>

        {filtradas.length === 0 ? (
          <p className="p-6 text-sm text-[var(--sec)]">
            {sucursales.length === 0 ? 'No hay sucursales activas.' : 'Ninguna sucursal coincide con la búsqueda.'}
          </p>
        ) : null}
      </div>

      {creando ? (
        <AsistenteNuevaSucursal
          onCerrar={() => setCreando(false)}
          onCreada={() => void refrescar()}
          onEntrar={(id) => {
            setCreando(false);
            void entrar(id);
          }}
        />
      ) : null}

      {modo ? (
        <DialogoSucursal
          modo={modo}
          onCerrar={() => setModo(null)}
          onGuardada={async () => {
            setModo(null);
            await refrescar();
          }}
        />
      ) : null}
    </section>
  );
}

function MarcaActual() {
  return (
    <span className="rounded-full bg-[color-mix(in_srgb,var(--neon)_14%,transparent)] px-2 py-0.5 text-[11px] font-semibold text-[var(--neon)]">
      Actual
    </span>
  );
}

function EstadoCaja({ sucursal }: { sucursal: ResumenSucursal }) {
  const abierta = Boolean(sucursal.cajaAbierta);
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold"
      title={abierta ? `Caja ${sucursal.cajaAbierta!.codigo} · ${sucursal.cajaAbierta!.cajero}` : 'Sin turno abierto'}
    >
      <span
        className="h-2 w-2 rounded-full"
        style={{ backgroundColor: abierta ? 'var(--libre)' : 'var(--linf)' }}
        aria-hidden
      />
      <span className={abierta ? 'text-[var(--txt)]' : 'text-[var(--sec)]'}>{abierta ? 'Abierta' : 'Cerrada'}</span>
    </span>
  );
}

function Acciones({
  sucursal,
  entrando,
  onEntrar,
  onEditar,
  onDesactivar,
}: {
  sucursal: ResumenSucursal;
  entrando: boolean;
  onEntrar: () => void;
  onEditar: () => void;
  onDesactivar: () => void;
}) {
  return (
    <div className="flex items-center justify-end gap-1.5">
      <Boton variante="secundario" className="!min-h-10 !px-3" disabled={entrando} aria-busy={entrando} onClick={onEntrar}>
        Entrar
      </Boton>
      <BotonIcono icono="lapiz" etiqueta={`Editar ${sucursal.nombre}`} onClick={onEditar} />
      <BotonIcono icono="basurero" etiqueta={`Desactivar ${sucursal.nombre}`} peligro onClick={onDesactivar} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Asistente de sucursal nueva (como «Nueva empresa» de YoContador)    */
/* ------------------------------------------------------------------ */

const PASOS = ['datos', 'configuracion', 'lista'] as const;
type Paso = (typeof PASOS)[number];
const ETIQUETA_PASO: Record<Paso, string> = { datos: 'Datos', configuracion: 'Configuración', lista: 'Lista' };

/** Lo que el sistema deja preparado al crear la sucursal (ver `planAlta` en el backend). */
const PREPARADO: { icono: NombreIcono; titulo: string; detalle: string }[] = [
  { icono: 'caja', titulo: 'Caja de mostrador', detalle: 'Lista para abrir el primer turno.' },
  { icono: 'salas', titulo: 'Zona «General»', detalle: 'Para agrupar las mesas que crees.' },
  { icono: 'reportes', titulo: 'Corte de jornada a las 06:00', detalle: 'Lo vendido de madrugada cuenta en la noche anterior.' },
  { icono: 'cobrar', titulo: 'Ticket y numeración', detalle: 'Ticket de 80 mm y correlativos propios del local.' },
  { icono: 'usuarios', titulo: 'Tu acceso como dueño', detalle: 'Puedes entrar y asignar a tu personal.' },
];

function AsistenteNuevaSucursal({
  onCerrar,
  onCreada,
  onEntrar,
}: {
  onCerrar: () => void;
  onCreada: () => void;
  onEntrar: (id: string) => void;
}) {
  const baseId = useId();
  const [paso, setPaso] = useState<Paso>('datos');
  const [datos, setDatos] = useState<DatosSucursal>(VACIO);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  const [creada, setCreada] = useState<SucursalDatos | null>(null);
  const enCurso = useRef(false);
  const indice = PASOS.indexOf(paso);

  const cambiar = <K extends keyof DatosSucursal>(clave: K, valor: DatosSucursal[K]) => {
    setDatos((prev) => ({ ...prev, [clave]: valor }));
    setErrores((prev) => {
      const resto = { ...prev };
      delete resto[clave];
      return resto;
    });
  };

  const crear = async (e: FormEvent) => {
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
      const nueva = await crearSucursal(parsed.data);
      setCreada(nueva);
      onCreada();
      setPaso('configuracion');
    } catch (err) {
      if (err instanceof ErrorApiCliente && err.detalles) {
        const mapa: Record<string, string> = {};
        for (const [k, lista] of Object.entries(err.detalles)) mapa[k] = lista[0] ?? 'Dato no válido';
        setErrores(mapa);
      } else {
        await avisar({
          titulo: 'No se creó la sucursal',
          mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
        });
      }
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  };

  const acciones =
    paso === 'datos' ? (
      <>
        <Boton variante="fantasma" disabled={enviando} onClick={onCerrar}>
          Cancelar
        </Boton>
        <Boton type="submit" form={ID_FORMULARIO_NUEVA} variante="primario" disabled={enviando} aria-busy={enviando}>
          {enviando ? 'Creando…' : 'Crear y continuar'}
        </Boton>
      </>
    ) : paso === 'configuracion' ? (
      <Boton variante="primario" onClick={() => setPaso('lista')}>
        Continuar
      </Boton>
    ) : (
      <>
        <Boton variante="fantasma" onClick={onCerrar}>
          Quedarme aquí
        </Boton>
        <Boton variante="primario" onClick={() => creada && onEntrar(creada.id)}>
          Entrar a {creada?.nombre ?? 'la sucursal'}
        </Boton>
      </>
    );

  return (
    <Dialogo
      abierto
      amplio
      titulo="Nueva sucursal"
      mensaje={paso === 'lista' ? 'Listo' : `Paso ${indice + 1} de ${PASOS.length - 1}`}
      onCerrar={() => {
        if (!enCurso.current) onCerrar();
      }}
      acciones={acciones}
    >
      {/* Progreso */}
      <ol className="mb-5 flex items-center gap-1.5" aria-label="Progreso">
        {PASOS.map((p, i) => (
          <li key={p} className="flex-1" aria-current={p === paso ? 'step' : undefined}>
            <span
              className={[
                'block h-1.5 rounded-full transition-colors duration-300',
                i < indice || paso === 'lista' ? 'bg-[var(--neon)]' : i === indice ? 'bg-[color-mix(in_srgb,var(--neon)_55%,transparent)]' : 'bg-[var(--lin)]',
              ].join(' ')}
            />
            <span className="sr-only">{ETIQUETA_PASO[p]}</span>
          </li>
        ))}
      </ol>

      <div key={paso} className="paso-asistente">
        {paso === 'datos' ? (
          <form id={ID_FORMULARIO_NUEVA} noValidate className="flex flex-col gap-3" onSubmit={(e) => void crear(e)}>
            <EncabezadoPaso
              icono="tienda"
              titulo="Datos de la sucursal"
              subtitulo="Los campos con * son obligatorios; el resto lo puedes completar ahora o más tarde."
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[8rem_1fr]">
              <CampoCodigoSucursal
                id={`${baseId}-codigo`}
                etiqueta="Código *"
                valor={datos.codigo}
                disabled={enviando}
                mensajeError={errores.codigo}
                onCambio={(v) => cambiar('codigo', v)}
              />
              <CampoTexto
                etiqueta="Nombre *"
                valor={datos.nombre}
                disabled={enviando}
                mensajeError={errores.nombre}
                onCambio={(v) => cambiar('nombre', v)}
              />
            </div>
            <p className="-mt-1 text-xs text-[var(--sec)]">
              El código va en los tickets y reportes (3 a 5 letras, por ejemplo NOR para Norte).
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <CampoTexto
                etiqueta="Ciudad"
                valor={datos.ciudad ?? ''}
                disabled={enviando}
                mensajeError={errores.ciudad}
                onCambio={(v) => cambiar('ciudad', v)}
              />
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
            <CampoTexto
              etiqueta="Dirección"
              variante="textoLibre"
              maxLength={200}
              valor={datos.direccion ?? ''}
              disabled={enviando}
              mensajeError={errores.direccion}
              onCambio={(v) => cambiar('direccion', v)}
            />
          </form>
        ) : paso === 'configuracion' ? (
          <div className="flex flex-col gap-3">
            <EncabezadoPaso
              icono="ajustes"
              titulo="Configuración inicial"
              subtitulo={`«${creada?.nombre ?? ''}» quedó lista para trabajar con esto. Puedes cambiarlo después en Ajustes.`}
            />
            <ul className="flex flex-col gap-2">
              {PREPARADO.map((item, i) => (
                <li
                  key={item.titulo}
                  style={{ animationDelay: `${i * 70}ms` }}
                  className="aparecer-asistente flex items-start gap-3 rounded-[var(--radio-chico)] border border-[var(--lin)] bg-[var(--bg)] px-3 py-2.5"
                >
                  <span className="mt-0.5 text-[var(--libre)]">
                    <Icono nombre={item.icono} tamano={18} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{item.titulo}</span>
                    <span className="block text-xs text-[var(--sec)]">{item.detalle}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 py-2 text-center">
            <span className="aparecer-asistente flex h-14 w-14 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--libre)_16%,transparent)] text-[var(--libre)]">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
            <h3 className="titulo-md">Tu sucursal está lista</h3>
            <p className="max-w-sm text-sm text-[var(--sec)]">
              Entra a «{creada?.nombre}» para crear sus mesas y tarifas, cargar productos y asignar a tu personal.
            </p>
            <dl className="mt-1 grid w-full grid-cols-1 gap-2 text-left text-sm sm:grid-cols-2">
              <Resumen etiqueta="Código" valor={creada?.codigo} />
              <Resumen etiqueta="Nombre" valor={creada?.nombre} />
              <Resumen etiqueta="Ciudad" valor={creada?.ciudad ?? 'Sin ciudad'} />
              <Resumen etiqueta="Teléfono" valor={creada?.telefono ?? 'Sin registrar'} />
            </dl>
          </div>
        )}
      </div>
    </Dialogo>
  );
}

function EncabezadoPaso({ icono, titulo, subtitulo }: { icono: NombreIcono; titulo: string; subtitulo: ReactNode }) {
  return (
    <div className="mb-1 flex items-start gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radio-dialogo)] bg-[color-mix(in_srgb,var(--neon)_14%,transparent)] text-[var(--neon)]">
        <Icono nombre={icono} tamano={18} />
      </span>
      <div className="min-w-0">
        <h3 className="font-semibold">{titulo}</h3>
        <p className="text-sm text-[var(--sec)]">{subtitulo}</p>
      </div>
    </div>
  );
}

function Resumen({ etiqueta, valor }: { etiqueta: string; valor?: string | null }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-[var(--radio-chico)] border border-[var(--lin)] bg-[var(--bg)] px-3 py-2">
      <dt className="text-[var(--sec)]">{etiqueta}</dt>
      <dd className="truncate font-semibold">{valor ?? '—'}</dd>
    </div>
  );
}

function DialogoSucursal({
  modo,
  onCerrar,
  onGuardada,
}: {
  modo: ModoDialogo;
  onCerrar: () => void;
  onGuardada: () => Promise<void>;
}) {
  const tituloId = useId();
  const inicial: DatosSucursal = {
    codigo: modo.sucursal.codigo,
    nombre: modo.sucursal.nombre,
    direccion: modo.sucursal.direccion,
    ciudad: modo.sucursal.ciudad,
    telefono: modo.sucursal.telefono,
  };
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
      await actualizarDatosSucursal(modo.sucursal.id, parsed.data);
      await onGuardada();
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
      enCurso.current = false;
      setEnviando(false);
    }
  };

  return (
    <Dialogo
      abierto
      amplio
      titulo={`Editar ${modo.sucursal.nombre}`}
      mensaje="Código, nombre y datos de contacto de este local."
      onCerrar={() => {
        if (!enCurso.current) onCerrar();
      }}
      acciones={
        <>
          <Boton variante="fantasma" disabled={enviando} onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" form={ID_FORMULARIO} variante="primario" disabled={enviando} aria-busy={enviando}>
            Guardar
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
  etiqueta = 'Código',
  valor,
  onCambio,
  mensajeError,
  disabled,
}: {
  id: string;
  etiqueta?: string;
  valor: string;
  onCambio: (v: string) => void;
  mensajeError?: string;
  disabled?: boolean;
}) {
  return (
    <Campo
      id={id}
      etiqueta={etiqueta}
      value={valor}
      disabled={disabled}
      mensajeError={mensajeError}
      autoCapitalize="characters"
      maxLength={5}
      onChange={(e) => onCambio(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5))}
    />
  );
}
