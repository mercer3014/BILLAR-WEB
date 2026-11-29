'use client';

import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { TicketCobro } from '@taco/shared';
import { formatoFechaHora, formatoHora } from '@/utils/fecha';
import { formatoBs, formatoDuracion } from '@/utils/formato';

/**
 * Nota de venta en papel de 58 u 80 mm. Siempre negro sobre blanco; estilos en `globals.css`.
 * Todo sale del contenido guardado al cobrar: una reimpresión muestra lo mismo.
 */
export function PapelTicket({ ticket }: { ticket: TicketCobro }) {
  const { contenido: c, vecesImpreso } = ticket;
  const hora = (fecha: string) => formatoHora(fecha, c.zonaHoraria);

  return (
    <article className={ticket.anchoPapel === 58 ? 'ticket ticket-58' : 'ticket'}>
      <header className="ticket-centro">
        <b>{c.negocio}</b>
        <span>{c.sucursal}</span>
        {c.direccion ? <span>{c.direccion}</span> : null}
        {c.telefono ? <span>Tel. {c.telefono}</span> : null}
        {c.nit ? <span>NIT {c.nit}</span> : null}
        {c.encabezado ? <span>{c.encabezado}</span> : null}
        <b>NOTA DE VENTA N.º {c.numeroTicket}</b>
        {vecesImpreso > 1 ? <b>REIMPRESIÓN (copia {vecesImpreso})</b> : null}
      </header>

      <Bloque>
        <Linea titulo="Cuenta N.º" valor={String(c.numeroCuenta)} />
        {c.mesa ? <Linea titulo="Mesa" valor={c.mesa} /> : null}
        <Linea titulo="Fecha" valor={formatoFechaHora(c.fecha, c.zonaHoraria)} />
        <Linea titulo="Atendió" valor={c.cajero} />
      </Bloque>

      {c.partidas.length > 0 ? (
        <Bloque titulo="Tiempo">
          {c.partidas.map((p) => (
            <Linea
              key={p.iniciaEn}
              titulo={`${hora(p.iniciaEn)} a ${p.terminaEn ? hora(p.terminaEn) : '—'}`}
              valor={
                p.minutosCobrados === p.minutosJugados
                  ? formatoDuracion(p.minutosJugados)
                  : `${formatoDuracion(p.minutosJugados)} (cobra ${formatoDuracion(p.minutosCobrados)})`
              }
            />
          ))}
        </Bloque>
      ) : null}

      <Bloque titulo="Detalle">
        {c.items.map((i, n) => (
          <Linea key={n} titulo={`${i.cantidad} x ${i.descripcion}`} valor={formatoBs(i.subtotal)} />
        ))}
      </Bloque>

      <Bloque>
        {c.descuentoTotal > 0 ? (
          <>
            <Linea titulo="Subtotal" valor={formatoBs(c.subtotal)} />
            {c.descuentos.map((d, n) => (
              <Linea key={n} titulo={`Desc. ${d.motivo}`} valor={`-${formatoBs(d.monto)}`} menor />
            ))}
            <Linea titulo="Descuento" valor={`-${formatoBs(c.descuentoTotal)}`} />
          </>
        ) : null}
        <Linea titulo="TOTAL" valor={formatoBs(c.total)} fuerte />
      </Bloque>

      {c.pagos.length > 0 ? (
        <Bloque titulo="Pagos">
          {c.pagos.map((p, n) => (
            <div key={n}>
              <Linea titulo={`${p.metodo}${p.pendiente ? ' (por verificar)' : ''}`} valor={formatoBs(p.monto)} />
              {p.recibido !== null && p.cambio > 0 ? (
                <Linea titulo="Recibido" valor={formatoBs(p.recibido)} menor />
              ) : null}
              {p.referencia ? <p className="ticket-texto ticket-menor">Ref. {p.referencia}</p> : null}
            </div>
          ))}
          <Linea titulo="Cambio" valor={formatoBs(c.cambio)} fuerte />
        </Bloque>
      ) : null}

      {c.fiado ? (
        <>
          <Bloque titulo="A crédito">
            <Linea titulo="Cliente" valor={c.fiado.cliente} />
            <Linea titulo="Queda debiendo" valor={formatoBs(c.fiado.monto)} fuerte />
            <Linea titulo="Deuda total" valor={formatoBs(c.fiado.deudaTotal)} />
          </Bloque>
          <div className="ticket-firmas">
            <span>Firma del cliente</span>
          </div>
        </>
      ) : null}

      <footer className="ticket-centro ticket-pie">
        {c.pie ? <span>{c.pie}</span> : null}
        <span>No es factura.</span>
      </footer>
    </article>
  );
}

/**
 * Copia del ticket fuera de la aplicación y diálogo de impresión del navegador.
 * Cada `ticket` nuevo (cada copia pedida al servidor) se imprime una vez.
 */
export function ImpresionTicket({ ticket }: { ticket: TicketCobro }) {
  useEffect(() => {
    // Un cuadro de espera: el ticket ya está pintado cuando se abre el diálogo de impresión
    const cuadro = requestAnimationFrame(() => window.print());
    return () => cancelAnimationFrame(cuadro);
  }, [ticket]);

  return createPortal(
    <div className="impresion-ticket">
      <style>{'@page { margin: 0; }'}</style>
      <PapelTicket ticket={ticket} />
    </div>,
    document.body,
  );
}

function Bloque({ titulo, children }: { titulo?: string; children: ReactNode }) {
  return (
    <section className="ticket-bloque">
      {titulo ? <h3>{titulo}</h3> : null}
      {children}
    </section>
  );
}

function Linea({ titulo, valor, fuerte, menor }: { titulo: string; valor: string; fuerte?: boolean; menor?: boolean }) {
  return (
    <p className={['ticket-linea', fuerte ? 'ticket-fuerte' : '', menor ? 'ticket-menor' : ''].join(' ')}>
      <span>{titulo}</span>
      <span>{valor}</span>
    </p>
  );
}
