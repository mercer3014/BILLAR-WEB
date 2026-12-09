'use client';

import { useMemo, useState } from 'react';
import {
  guardarTicketSchema,
  type ConfiguracionTicketDetalle,
  type ConfiguracionTicketVista,
  type TicketCobro,
} from '@taco/shared';
import { PapelTicket } from '@/components/salon/ticket-cobro';
import { Boton } from '@/components/ui/boton';
import { CamposCompactos } from '@/components/ui/campo';
import { CampoTexto } from '@/components/ui/campos';
import { avisar } from '@/components/ui/dialogo';
import { CLAVE_TICKET, useInvalidarAjustes, useTicketConfig } from '@/hooks/use-ajustes';
import { guardarConfiguracionTicket } from '@/services/ticket.service';
import { ErrorApiCliente } from '@/services/api';
import { EstadoCarga, EstadoError, MarcoAjustes } from './estado-carga';

type ClaveCasilla = {
  [K in keyof ConfiguracionTicketDetalle]: ConfiguracionTicketDetalle[K] extends boolean ? K : never;
}[keyof ConfiguracionTicketDetalle];

/** Lo que se puede mostrar u ocultar en el papel, con una línea que explica qué es. */
const QUE_SE_IMPRIME: Array<{ clave: ClaveCasilla; etiqueta: string; ayuda: string }> = [
  { clave: 'mostrarLogo', etiqueta: 'Logo', ayuda: 'Arriba del todo, en blanco y negro.' },
  { clave: 'mostrarCliente', etiqueta: 'Nombre del cliente', ayuda: 'Si la cuenta tiene un cliente asignado.' },
  { clave: 'mostrarMesa', etiqueta: 'Mesa', ayuda: 'La mesa donde se jugó o consumió.' },
  { clave: 'mostrarCajero', etiqueta: 'Cajero', ayuda: 'Quién cobró («Atendió»).' },
  { clave: 'mostrarTiempo', etiqueta: 'Detalle de tiempo', ayuda: 'Hora de inicio, de fin y minutos jugados.' },
  { clave: 'mostrarDocumento', etiqueta: 'NIT del negocio', ayuda: 'El NIT de la empresa bajo el nombre.' },
];

const AL_COBRAR: Array<{ clave: ClaveCasilla; etiqueta: string; ayuda: string }> = [
  { clave: 'imprimirAlCobrar', etiqueta: 'Imprimir al cobrar', ayuda: 'El ticket sale apenas se cobra.' },
  { clave: 'abrirGaveta', etiqueta: 'Abrir la gaveta al cobrar', ayuda: 'Abre el cajón del dinero.' },
];

function Casilla({
  etiqueta,
  ayuda,
  activo,
  onCambio,
}: {
  etiqueta: string;
  ayuda: string;
  activo: boolean;
  onCambio: (v: boolean) => void;
}) {
  return (
    <label className="flex min-h-[var(--control-h)] cursor-pointer items-start gap-2 rounded-sm px-2 py-1.5 hover:bg-[var(--ele)]">
      <input
        type="checkbox"
        className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--neon)]"
        checked={activo}
        onChange={(e) => onCambio(e.target.checked)}
      />
      <span className="flex min-w-0 flex-col">
        <span className="text-sm font-medium text-[var(--txt)]">{etiqueta}</span>
        <span className="text-xs text-[var(--sec)]">{ayuda}</span>
      </span>
    </label>
  );
}

/** Solo lo que acepta `PUT /ticket` (sin el logo, que es de solo lectura). */
function aGuardar(v: ConfiguracionTicketVista): ConfiguracionTicketDetalle {
  const { logoUrl, ...resto } = v;
  void logoUrl;
  return resto;
}

/** Ticket de ejemplo para la vista previa: se pinta con el mismo componente que el impreso. */
function ticketDeEjemplo(d: ConfiguracionTicketVista, ahora: Date): TicketCobro {
  const hace = (minutos: number) => new Date(ahora.getTime() - minutos * 60_000).toISOString();
  return {
    comprobanteId: 'ejemplo',
    numero: 482,
    vecesImpreso: 1,
    anchoPapel: d.anchoPapel === 'MM58' ? 58 : 80,
    opciones: {
      mostrarCliente: d.mostrarCliente,
      mostrarMesa: d.mostrarMesa,
      mostrarCajero: d.mostrarCajero,
      mostrarTiempo: d.mostrarTiempo,
      logoUrl: d.mostrarLogo ? d.logoUrl : null,
    },
    contenido: {
      negocio: d.nombreNegocio || 'NOMBRE DEL NEGOCIO',
      sucursal: 'Sucursal Centro',
      direccion: 'Av. Ejemplo 123',
      telefono: '70000000',
      nit: d.mostrarDocumento ? '1029384015' : null,
      encabezado: d.encabezado,
      pie: d.pie,
      zonaHoraria: 'America/La_Paz',
      numeroTicket: 482,
      numeroCuenta: 1250,
      mesa: 'Pool 3',
      cliente: 'Juan Pérez',
      cajero: 'María López',
      fecha: ahora.toISOString(),
      partidas: [
        { modalidad: 'LIBRE', iniciaEn: hace(75), terminaEn: ahora.toISOString(), minutosJugados: 75, minutosCobrados: 75 },
      ],
      items: [
        { descripcion: 'Tiempo de mesa Pool 3', cantidad: 1, precioUnitario: 25, subtotal: 25, descuento: 0 },
        { descripcion: 'Paceña 620 ml', cantidad: 2, precioUnitario: 18, subtotal: 36, descuento: 0 },
        { descripcion: 'Papas fritas', cantidad: 1, precioUnitario: 15, subtotal: 15, descuento: 0 },
      ],
      descuentos: [],
      subtotal: 76,
      descuentoTotal: 0,
      total: 76,
      pagos: [{ metodo: 'Efectivo', monto: 76, recibido: 100, cambio: 24, referencia: null, pendiente: false }],
      cambio: 24,
      fiado: null,
    },
  };
}

export function SeccionTicket() {
  const consulta = useTicketConfig(true);
  const invalidar = useInvalidarAjustes();
  const [borrador, setBorrador] = useState<ConfiguracionTicketVista | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});
  // Hora fija de la vista previa: no cambia a cada tecla
  const [ahora] = useState(() => new Date());

  const datos = useMemo(() => borrador ?? consulta.data ?? null, [borrador, consulta.data]);
  const ejemplo = useMemo(() => (datos ? ticketDeEjemplo(datos, ahora) : null), [datos, ahora]);

  const cambiar = <K extends keyof ConfiguracionTicketDetalle>(clave: K, valor: ConfiguracionTicketDetalle[K]) => {
    if (!consulta.data) return;
    const base = borrador ?? consulta.data;
    setBorrador({ ...base, [clave]: valor });
  };

  const guardar = async () => {
    if (!datos || guardando) return;
    const parsed = guardarTicketSchema.safeParse(aGuardar(datos));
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
      setErrores({});
      invalidar([CLAVE_TICKET]);
      await avisar({ titulo: 'Ticket actualizado', mensaje: 'Los próximos tickets saldrán con esta configuración.' });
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
  if (!datos || !ejemplo) return null;

  return (
    <MarcoAjustes
      titulo="Ticket e impresión"
      descripcion="Qué datos salen en el ticket que se entrega al cliente. La vista previa usa datos de ejemplo."
    >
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
                  etiqueta="Texto de arriba (opcional)"
                  variante="textoLibre"
                  valor={datos.encabezado ?? ''}
                  onCambio={(v) => cambiar('encabezado', v || null)}
                  mensajeError={errores.encabezado}
                />
              </div>

              <div className="flex flex-col gap-1 sm:col-span-4">
                <span className="etiqueta-campo">Ancho del papel</span>
                <div
                  className="grid grid-cols-2 overflow-hidden rounded-sm border border-[var(--linf)] bg-[var(--bg)]"
                  role="group"
                  aria-label="Ancho del papel"
                >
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
                          'h-[var(--control-h)] border-l border-[var(--linf)] px-2 text-xs font-semibold first:border-l-0',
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
                  etiqueta="Nombre de la impresora"
                  valor={datos.nombreImpresora ?? ''}
                  onCambio={(v) => cambiar('nombreImpresora', v || null)}
                  mensajeError={errores.nombreImpresora}
                />
              </div>

              <div className="sm:col-span-4">
                <CampoTexto
                  etiqueta="Texto de abajo (opcional)"
                  variante="textoLibre"
                  valor={datos.pie ?? ''}
                  onCambio={(v) => cambiar('pie', v || null)}
                  mensajeError={errores.pie}
                />
              </div>

              <fieldset className="flex min-w-0 flex-col gap-1 sm:col-span-12">
                <legend className="etiqueta-campo mb-1">Qué se imprime</legend>
                <div className="grid grid-cols-1 gap-x-2 rounded-sm border border-[var(--lin)] bg-[var(--bg)] p-1 sm:grid-cols-2">
                  {QUE_SE_IMPRIME.map((c) => (
                    <Casilla
                      key={c.clave}
                      etiqueta={c.etiqueta}
                      ayuda={c.ayuda}
                      activo={datos[c.clave]}
                      onCambio={(v) => cambiar(c.clave, v)}
                    />
                  ))}
                </div>
                <p className="text-xs text-[var(--sec)]">
                  La fecha, la hora y el número del ticket se imprimen siempre.
                  {datos.mostrarLogo && !datos.logoUrl
                    ? ' Todavía no hay logo: súbelo en «Logo y nombre del negocio», en la lista de sucursales.'
                    : ''}
                </p>
              </fieldset>

              <fieldset className="flex min-w-0 flex-col gap-1 sm:col-span-12">
                <legend className="etiqueta-campo mb-1">Al cobrar</legend>
                <div className="grid grid-cols-1 gap-x-2 rounded-sm border border-[var(--lin)] bg-[var(--bg)] p-1 sm:grid-cols-2">
                  {AL_COBRAR.map((c) => (
                    <Casilla
                      key={c.clave}
                      etiqueta={c.etiqueta}
                      ayuda={c.ayuda}
                      activo={datos[c.clave]}
                      onCambio={(v) => cambiar(c.clave, v)}
                    />
                  ))}
                </div>
              </fieldset>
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
              Descartar cambios
            </Boton>
            <Boton type="submit" form="form-ticket" variante="primario" disabled={guardando} aria-busy={guardando}>
              {guardando ? 'Guardando…' : 'Guardar'}
            </Boton>
          </footer>
        </form>

        {/* Vista previa en vivo con datos de ejemplo */}
        <section
          className="flex min-w-0 flex-col overflow-hidden rounded-md border border-[var(--lin)] bg-[var(--sup)] lg:col-span-5"
          aria-label="Vista previa del ticket"
        >
          <header className="flex flex-wrap items-center justify-between gap-x-2 border-b border-[var(--lin)] px-3 py-2">
            <h3 className="etiqueta text-[var(--sec)]">Vista previa · papel de {ejemplo.anchoPapel} mm</h3>
            <span className="text-xs text-[var(--sec)]">Datos de ejemplo</span>
          </header>
          <div className="flex justify-center overflow-x-auto bg-[var(--bg)] p-3">
            <div className="shadow-[var(--sombra-dialogo)]">
              <PapelTicket ticket={ejemplo} />
            </div>
          </div>
        </section>
      </div>
    </MarcoAjustes>
  );
}
