import type { ReactNode } from 'react';
import type { ReporteCaja } from '@taco/shared';
import { ACCION_MOVIMIENTO } from '@/components/caja/textos-caja';
import { ESTADO_ARQUEO, formatoConSigno, formatoDia } from '@/utils/caja-vista';
import { formatoFechaHoraCorta, formatoHora } from '@/utils/fecha';
import { formatoBs } from '@/utils/formato';

/**
 * Reporte X o Z con forma de ticket de 80 mm. Siempre negro sobre blanco (es papel):
 * los estilos están en `globals.css` (`.ticket`). No es un documento fiscal.
 */
export function TicketCaja({ reporte }: { reporte: ReporteCaja }) {
  const { turno, efectivo, cierre } = reporte;
  const confirmadas = reporte.ventas.filter((v) => v.confirmado.cantidad > 0);
  const pendientes = reporte.ventas.filter((v) => v.pendiente.cantidad > 0);

  return (
    <article className="ticket">
      <header className="ticket-centro">
        <b>{reporte.negocio}</b>
        <span>{reporte.sucursal}</span>
        <b>{reporte.tipo === 'Z' ? 'CIERRE DE CAJA' : 'RESUMEN DEL TURNO (CAJA ABIERTA)'}</b>
        <span>
          {reporte.caja} · Turno N.º {turno.numero}
        </span>
      </header>

      <Bloque>
        <Linea titulo="Jornada" valor={formatoDia(turno.fechaOperativa)} />
        <Linea titulo="Cajero" valor={turno.cajero} />
        <Linea titulo="Apertura" valor={formatoFechaHoraCorta(turno.abiertoEn)} />
        {turno.cerradoEn ? <Linea titulo="Cierre" valor={formatoFechaHoraCorta(turno.cerradoEn)} /> : null}
        <Linea titulo="Emitido" valor={formatoFechaHoraCorta(reporte.emitidoEn)} />
        <Linea titulo="Por" valor={reporte.emitidoPor} />
        <Linea titulo="Cuentas cobradas" valor={String(reporte.cantidadCobros)} />
        <Linea titulo="Mermas (costo)" valor={formatoBs(reporte.mermasCosto)} />
        {reporte.cuentasAbiertas > 0 ? (
          <Linea titulo="Cuentas abiertas" valor={String(reporte.cuentasAbiertas)} />
        ) : null}
      </Bloque>

      <Bloque titulo="Cobrado y confirmado">
        {confirmadas.map((v) => (
          <Linea key={v.codigo} titulo={`${v.nombre} (${v.confirmado.cantidad})`} valor={formatoBs(v.confirmado.total)} />
        ))}
        <Linea titulo="Total confirmado" valor={formatoBs(reporte.totalConfirmado)} fuerte />
      </Bloque>

      <Bloque titulo="Pendiente de verificar">
        {pendientes.map((v) => (
          <Linea key={v.codigo} titulo={`${v.nombre} (${v.pendiente.cantidad})`} valor={formatoBs(v.pendiente.total)} />
        ))}
        <Linea titulo="Total pendiente" valor={formatoBs(reporte.totalPendiente)} fuerte />
        {reporte.pendientes.map((p) => (
          <Linea
            key={p.id}
            titulo={`N.º ${p.cuentaNumero} ${p.metodo} ${p.referencia ?? ''}`}
            valor={formatoBs(p.monto)}
            menor
          />
        ))}
      </Bloque>

      <Bloque titulo="Efectivo en caja">
        <Linea titulo="Fondo inicial" valor={formatoBs(efectivo.fondoInicial)} />
        <Linea titulo="+ Cobros en efectivo" valor={formatoBs(efectivo.cobros)} />
        <Linea titulo="+ Efectivo agregado" valor={formatoBs(efectivo.ingresos)} />
        <Linea titulo="- Gastos y pagos" valor={formatoBs(efectivo.egresos)} />
        <Linea titulo="- A caja fuerte" valor={formatoBs(efectivo.sangrias)} />
        <Linea titulo="Esperado" valor={formatoBs(efectivo.esperado)} fuerte />
      </Bloque>

      {reporte.movimientos.length > 0 ? (
        <Bloque titulo="Movimientos">
          {reporte.movimientos.map((m) => (
            <Linea
              key={m.id}
              titulo={`${formatoHora(m.fecha)} ${ACCION_MOVIMIENTO[m.clase].corto}: ${m.concepto}${m.anulado ? ' (anulado)' : ''}`}
              valor={formatoConSigno(m.direccion === 'ENTRADA' ? m.monto : -m.monto)}
              menor
            />
          ))}
        </Bloque>
      ) : null}

      {cierre ? (
        <>
          <Bloque titulo="Conteo">
            {cierre.conteo.map((l) => (
              <Linea key={l.etiqueta} titulo={`${l.etiqueta} x ${l.cantidad}`} valor={formatoBs(l.subtotal)} />
            ))}
            <Linea titulo="Contado" valor={formatoBs(cierre.contado)} fuerte />
          </Bloque>
          <Bloque titulo="Arqueo">
            <Linea
              titulo={`Diferencia: ${ESTADO_ARQUEO[cierre.estado].texto.toUpperCase()}`}
              valor={formatoConSigno(cierre.diferencia)}
              fuerte
            />
            <Linea titulo="Tolerancia" valor={formatoBs(cierre.tolerancia)} />
            <Linea titulo="Conteos realizados" valor={String(cierre.conteosRealizados)} />
            <Linea titulo="Fondo que queda" valor={formatoBs(cierre.fondoSiguiente)} />
            <Linea titulo="Efectivo a retirar" valor={formatoBs(cierre.aRetirar)} fuerte />
            <Linea titulo="Cerrado por" valor={cierre.cerradoPor} />
            {cierre.aprobadoPor ? <Linea titulo="Diferencia aprobada por" valor={cierre.aprobadoPor} /> : null}
            {cierre.comentario ? <p className="ticket-texto">Comentario: {cierre.comentario}</p> : null}
          </Bloque>
          <div className="ticket-firmas">
            <span>Firma cajero</span>
            <span>Firma encargado</span>
          </div>
        </>
      ) : null}

      <footer className="ticket-centro ticket-pie">
        <span>Reporte interno. No es factura.</span>
        {cierre ? <span>Código {cierre.huella.slice(0, 16)}</span> : null}
      </footer>
    </article>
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
