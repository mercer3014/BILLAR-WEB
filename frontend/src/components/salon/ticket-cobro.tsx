'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { OPCIONES_IMPRESION_POR_DEFECTO, type TicketCobro } from '@taco/shared';
import { formatoFechaHora, formatoHora } from '@/utils/fecha';
import { formatoBs, formatoDuracion } from '@/utils/formato';

/**
 * Nota de venta en papel de 58 u 80 mm. Siempre negro sobre blanco; estilos en `globals.css`.
 * Todo sale del contenido guardado al cobrar: una reimpresión muestra lo mismo.
 */
export function PapelTicket({ ticket }: { ticket: TicketCobro }) {
  const { contenido: c, vecesImpreso } = ticket;
  // Opciones vigentes de la sucursal; la fecha y el número del ticket salen siempre
  const o = ticket.opciones ?? { ...OPCIONES_IMPRESION_POR_DEFECTO, logoUrl: null };
  const hora = (fecha: string) => formatoHora(fecha, c.zonaHoraria);

  return (
    <article className={ticket.anchoPapel === 58 ? 'ticket ticket-58' : 'ticket'}>
      <header className="ticket-centro">
        {o.logoUrl ? (
          // Logo en blanco y negro, como sale en la impresora térmica
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={o.logoUrl}
            alt=""
            className="mx-auto mb-1 block max-h-16 w-auto max-w-[60%] object-contain"
            style={{ filter: 'grayscale(1) contrast(1.4)' }}
          />
        ) : null}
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
        {o.mostrarMesa && c.mesa ? <Linea titulo="Mesa" valor={c.mesa} /> : null}
        <Linea titulo="Fecha" valor={formatoFechaHora(c.fecha, c.zonaHoraria)} />
        {o.mostrarCliente && c.cliente ? <Linea titulo="Cliente" valor={c.cliente} /> : null}
        {o.mostrarCajero && c.cajero ? <Linea titulo="Atendió" valor={c.cajero} /> : null}
      </Bloque>

      {o.mostrarTiempo && c.partidas.length > 0 ? (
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
  const contenedor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelado = false;
    // Un cuadro de espera: el ticket ya está pintado cuando se abre el diálogo de impresión.
    // Si lleva logo, se espera a que cargue (como mucho 1,5 s) para que no salga en blanco.
    const cuadro = requestAnimationFrame(() => {
      const imagenes = Array.from(contenedor.current?.querySelectorAll('img') ?? []);
      const cargas = imagenes.map((img) => (img.complete ? Promise.resolve() : img.decode().catch(() => undefined)));
      const limite = new Promise<void>((listo) => setTimeout(listo, 1500));
      void Promise.race([Promise.all(cargas), limite]).then(() => {
        if (!cancelado) window.print();
      });
    });
    return () => {
      cancelado = true;
      cancelAnimationFrame(cuadro);
    };
  }, [ticket]);

  return createPortal(
    <div ref={contenedor} className="impresion-ticket">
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
