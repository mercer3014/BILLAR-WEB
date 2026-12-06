'use client';

import { useMemo, useState } from 'react';
import { guardarTicketSchema, type ConfiguracionTicketDetalle } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { CamposCompactos } from '@/components/ui/campo';
import { CampoTexto } from '@/components/ui/campos';
import { avisar } from '@/components/ui/dialogo';
import { CLAVE_TICKET, useInvalidarAjustes, useTicketConfig } from '@/hooks/use-ajustes';
import { guardarConfiguracionTicket } from '@/services/ticket.service';
import { ErrorApiCliente } from '@/services/api';
import { EstadoCarga, EstadoError, MarcoAjustes } from './estado-carga';

function Casilla({
  etiqueta,
  activo,
  onCambio,
}: {
  etiqueta: string;
  activo: boolean;
  onCambio: (v: boolean) => void;
}) {
  return (
    <label className="flex min-h-[38px] cursor-pointer items-center gap-2 text-xs font-medium [@media(pointer:coarse)]:min-h-[44px]">
      <input
        type="checkbox"
        className="h-4 w-4 shrink-0 accent-[var(--neon)]"
        checked={activo}
        onChange={(e) => onCambio(e.target.checked)}
      />
      <span className="text-[var(--txt)]">{etiqueta}</span>
    </label>
  );
}

export function SeccionTicket() {
  const consulta = useTicketConfig(true);
  const invalidar = useInvalidarAjustes();
  const [borrador, setBorrador] = useState<ConfiguracionTicketDetalle | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});

  const datos = useMemo(() => borrador ?? consulta.data ?? null, [borrador, consulta.data]);

  const cambiar = <K extends keyof ConfiguracionTicketDetalle>(clave: K, valor: ConfiguracionTicketDetalle[K]) => {
    if (!consulta.data) return;
    const base = borrador ?? consulta.data;
    setBorrador({ ...base, [clave]: valor });
  };

  const guardar = async () => {
    if (!datos || guardando) return;
    const parsed = guardarTicketSchema.safeParse(datos);
    if (!parsed.success) {
      const mapa: Record<string, string> = {};
      for (const issue of parsed.error.issues) mapa[String(issue.path[0])] = issue.message;
      setErrores(mapa);
      return;
    }
    setGuardando(true);
    try {
      await guardarConfiguracionTicket(parsed.data);
      setBorrador(null);
      invalidar([CLAVE_TICKET]);
      await avisar({ titulo: 'Ticket actualizado', mensaje: 'La configuración de impresión quedó guardada.' });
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
    return <EstadoError mensaje={consulta.error.message} onReintentar={() => void consulta.refetch()} />;
  }
  if (!datos) return null;

  return (
    <MarcoAjustes titulo="Ticket e impresión" descripcion="Texto del comprobante, ancho de papel y vista previa.">
      <div className="grid min-w-0 grid-cols-1 items-start gap-3 lg:grid-cols-12">
        <form
          id="form-ticket"
          noValidate
          className="flex min-w-0 flex-col overflow-hidden rounded-md border border-[var(--linf)] bg-[var(--sup)] lg:col-span-7"
          onSubmit={(e) => {
            e.preventDefault();
            void guardar();
          }}
        >
          <CamposCompactos>
            <div className="grid min-w-0 grid-cols-1 gap-2.5 p-3 sm:grid-cols-12 [&>*]:min-w-0">
              <div className="sm:col-span-6">
                <CampoTexto
                  etiqueta="Nombre del negocio"
                  variante="textoLibre"
                  valor={datos.nombreNegocio}
                  onCambio={(v) => cambiar('nombreNegocio', v)}
                  mensajeError={errores.nombreNegocio}
                />
              </div>

              <div className="sm:col-span-6">
                <CampoTexto
                  etiqueta="Encabezado"
                  variante="textoLibre"
                  valor={datos.encabezado ?? ''}
                  onCambio={(v) => cambiar('encabezado', v || null)}
                  mensajeError={errores.encabezado}
                />
              </div>

              <div className="flex flex-col gap-0.5 sm:col-span-4">
                <span className="etiqueta texto-secundario text-xs leading-tight">Ancho de papel</span>
                <div className="grid grid-cols-2 overflow-hidden rounded-sm border border-[var(--linf)] bg-[var(--bg)]" role="group" aria-label="Ancho de papel">
                  {(
                    [
                      ['MM58', '58 mm'],
                      ['MM80', '80 mm'],
                    ] as const
                  ).map(([valor, texto]) => {
                    const activo = datos.anchoPapel === valor;
                    return (
                      <button
                        key={valor}
                        type="button"
                        aria-pressed={activo}
                        onClick={() => cambiar('anchoPapel', valor)}
                        className={[
                          'min-h-[40px] border-l border-[var(--linf)] px-2 text-xs font-semibold first:border-l-0 [@media(pointer:coarse)]:min-h-[44px]',
                          activo ? 'bg-[var(--txt)] text-[var(--bg)]' : 'text-[var(--txt)]',
                        ].join(' ')}
                      >
                        {texto}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="sm:col-span-4">
                <CampoTexto
                  etiqueta="Impresora"
                  valor={datos.nombreImpresora ?? ''}
                  onCambio={(v) => cambiar('nombreImpresora', v || null)}
                  mensajeError={errores.nombreImpresora}
                />
              </div>

              <div className="sm:col-span-4">
                <CampoTexto
                  etiqueta="Pie del ticket"
                  variante="textoLibre"
                  valor={datos.pie ?? ''}
                  onCambio={(v) => cambiar('pie', v || null)}
                  mensajeError={errores.pie}
                />
              </div>

              <div className="grid grid-cols-1 gap-1.5 rounded-sm border border-[var(--lin)] bg-[var(--bg)] px-3 py-1.5 sm:col-span-12 sm:grid-cols-3">
                <Casilla
                  etiqueta="Mostrar documento"
                  activo={datos.mostrarDocumento}
                  onCambio={(v) => cambiar('mostrarDocumento', v)}
                />
                <Casilla
                  etiqueta="Abrir gaveta al cobrar"
                  activo={datos.abrirGaveta}
                  onCambio={(v) => cambiar('abrirGaveta', v)}
                />
                <Casilla
                  etiqueta="Imprimir al cobrar"
                  activo={datos.imprimirAlCobrar}
                  onCambio={(v) => cambiar('imprimirAlCobrar', v)}
                />
              </div>
            </div>
          </CamposCompactos>

          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--lin)] bg-[var(--ele)] px-3 py-2">
            <Boton
              variante="fantasma"
              type="button"
              className="!px-3"
              disabled={!borrador || guardando}
              onClick={() => {
                setBorrador(null);
                setErrores({});
              }}
            >
              Descartar
            </Boton>
            <Boton type="submit" form="form-ticket" variante="primario" disabled={guardando} aria-busy={guardando}>
              {guardando ? 'Guardando…' : 'Guardar'}
            </Boton>
          </footer>
        </form>

        {/* Vista previa en vivo del ticket */}
        <section
          className="flex min-w-0 flex-col overflow-hidden rounded-md border border-[var(--lin)] bg-[var(--sup)] lg:col-span-5"
          aria-label="Vista previa del ticket"
        >
          <header className="flex items-center justify-between gap-2 border-b border-[var(--lin)] px-3 py-2">
            <h3 className="etiqueta text-[var(--sec)]">
              Vista previa · {datos.anchoPapel === 'MM58' ? '58 mm · 32 col.' : '80 mm · 40 col.'}
            </h3>
          </header>
          <div className="flex justify-center overflow-x-auto bg-[var(--bg)] p-3">
            <article className={['ticket shadow-[var(--sombra-dialogo)]', datos.anchoPapel === 'MM58' ? 'ticket-58' : ''].join(' ')}>
              <header className="ticket-centro">
                <b>{datos.nombreNegocio || 'NOMBRE DEL NEGOCIO'}</b>
                {datos.encabezado ? <span>{datos.encabezado}</span> : null}
              </header>
              <div className="ticket-bloque">
                <p className="ticket-linea">
                  <span>Ticket N.º 000482</span>
                  <span>28/11/2026</span>
                </p>
                <p className="ticket-linea">
                  <span>Mesa: POOL 3</span>
                  <span>20:52</span>
                </p>
              </div>
              <div className="ticket-bloque">
                <p className="ticket-linea">
                  <span>1 Tiempo mesa · 1h 15</span>
                  <span>25,00</span>
                </p>
                <p className="ticket-linea">
                  <span>2 Paceña 620 ml</span>
                  <span>36,00</span>
                </p>
              </div>
              <div className="ticket-bloque">
                <p className="ticket-linea ticket-fuerte">
                  <span>TOTAL Bs</span>
                  <span>61,00</span>
                </p>
              </div>
              {datos.mostrarDocumento ? (
                <div className="ticket-bloque ticket-menor">
                  <p>NIT/CI: 1029384015</p>
                  <p>Razón social: Sánchez</p>
                </div>
              ) : null}
              <footer className="ticket-centro ticket-pie ticket-menor">
                <span>{datos.pie || 'Este ticket no es factura'}</span>
              </footer>
            </article>
          </div>
        </section>
      </div>
    </MarcoAjustes>
  );
}