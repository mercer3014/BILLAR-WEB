'use client';

import { useMemo, useState } from 'react';
import { guardarTicketSchema, type ConfiguracionTicketDetalle } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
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
    <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-sm">
      <input
        type="checkbox"
        className="h-5 w-5 accent-[var(--neon)]"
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
    <MarcoAjustes titulo="Ticket e impresión" descripcion="Texto del comprobante y comportamiento de la impresora.">
      <form
        id="form-ticket"
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void guardar();
        }}
      >
      <div className="grid gap-4 border border-[var(--linf)] bg-[var(--sup)] p-4 lg:grid-cols-2 lg:p-5">
        <label className="flex min-h-[44px] flex-col gap-1 text-sm">
          <span className="etiqueta texto-secundario">Ancho de papel</span>
          <select
            className="min-h-[44px] border border-[var(--linf)] bg-[var(--bg)] px-3"
            value={datos.anchoPapel}
            onChange={(e) => cambiar('anchoPapel', e.target.value as ConfiguracionTicketDetalle['anchoPapel'])}
          >
            <option value="MM80">80 mm</option>
            <option value="MM58">58 mm</option>
          </select>
        </label>
        <CampoTexto
          etiqueta="Nombre del negocio"
          variante="textoLibre"
          valor={datos.nombreNegocio}
          onCambio={(v) => cambiar('nombreNegocio', v)}
          mensajeError={errores.nombreNegocio}
        />
        <CampoTexto
          etiqueta="Encabezado"
          variante="textoLibre"
          valor={datos.encabezado ?? ''}
          onCambio={(v) => cambiar('encabezado', v || null)}
          mensajeError={errores.encabezado}
        />
        <CampoTexto
          etiqueta="Pie"
          variante="textoLibre"
          valor={datos.pie ?? ''}
          onCambio={(v) => cambiar('pie', v || null)}
          mensajeError={errores.pie}
        />
        <CampoTexto
          etiqueta="Nombre de impresora"
          valor={datos.nombreImpresora ?? ''}
          onCambio={(v) => cambiar('nombreImpresora', v || null)}
          mensajeError={errores.nombreImpresora}
        />
        <div className="flex flex-col gap-2 lg:col-span-2">
          <Casilla etiqueta="Mostrar documento en el ticket" activo={datos.mostrarDocumento} onCambio={(v) => cambiar('mostrarDocumento', v)} />
          <Casilla etiqueta="Abrir gaveta al cobrar" activo={datos.abrirGaveta} onCambio={(v) => cambiar('abrirGaveta', v)} />
          <Casilla etiqueta="Imprimir al cobrar" activo={datos.imprimirAlCobrar} onCambio={(v) => cambiar('imprimirAlCobrar', v)} />
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-3">
        <Boton
          variante="fantasma"
          type="button"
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
      </div>
      </form>
    </MarcoAjustes>
  );
}