'use client';

import { useRef, useState } from 'react';
import { tienePermiso, type ResultadoCobro, type TicketCobro } from '@taco/shared';
import { useSesion } from '@/components/providers/contexto-sesion';
import { ImpresionTicket, PapelTicket } from '@/components/salon/ticket-cobro';
import { Boton } from '@/components/ui/boton';
import { Dialogo, avisar } from '@/components/ui/dialogo';
import { imprimirTicket, reimprimirTicket } from '@/services/cuentas.service';
import { formatoBs } from '@/utils/formato';

type Props = {
  titulo: string;
  resultado: ResultadoCobro;
  onCerrar: () => void;
  alDevolverFoco?: () => void;
};

/** Resultado del cobro: cambio a entregar, lo fiado y el ticket para imprimir. */
export function DialogoCobrado({ titulo, resultado, onCerrar, alDevolverFoco }: Props) {
  const { usuario } = useSesion();
  const puedeReimprimir =
    usuario.usuario.esPropietario || tienePermiso(usuario.permisos, 'comprobantes.reimprimir');
  const [ticket, setTicket] = useState<TicketCobro | null>(null);
  const [pidiendo, setPidiendo] = useState(false);
  const enCurso = useRef(false);

  const imprimir = async () => {
    if (enCurso.current) return;
    enCurso.current = true;
    setPidiendo(true);
    try {
      setTicket(await (ticket ? reimprimirTicket : imprimirTicket)(resultado.cuentaId));
    } catch (err) {
      await avisar({ titulo: 'No se pudo imprimir', mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.' });
    } finally {
      enCurso.current = false;
      setPidiendo(false);
    }
  };

  return (
    <>
      <Dialogo
        abierto
        titulo={titulo}
        mensaje={`Cuenta N.º ${resultado.numero} · total ${formatoBs(resultado.total)}.`}
        onCerrar={onCerrar}
        alDevolverFoco={alDevolverFoco}
        acciones={
          <>
            <Boton variante="fantasma" onClick={onCerrar}>
              Cerrar
            </Boton>
            <Boton
              variante="primario"
              onClick={() => void imprimir()}
              disabled={pidiendo || (ticket !== null && !puedeReimprimir)}
              aria-busy={pidiendo}
            >
              {ticket && puedeReimprimir ? 'Reimprimir ticket' : 'Imprimir ticket'}
            </Boton>
          </>
        }
      >
        <div className="flex flex-col gap-2.5">
          {resultado.cambio > 0 ? (
            <p className="flex items-baseline justify-between gap-3 rounded-md border border-[var(--libre)] bg-[var(--bg)] px-3 py-2">
              <span className="text-sm font-semibold">Entrega de cambio</span>
              <span className="cifras-xl text-[var(--libre)]">{formatoBs(resultado.cambio)}</span>
            </p>
          ) : null}
          {resultado.fiado ? (
            <p className="text-sm">
              <b>{formatoBs(resultado.fiado.monto)}</b> quedan a cuenta de <b>{resultado.fiado.cliente}</b>. Ahora debe{' '}
              {formatoBs(resultado.fiado.deudaTotal)} en total.
            </p>
          ) : null}
          {resultado.pagos.some((p) => p.estado === 'PENDIENTE') ? (
            <p className="text-sm text-[var(--sec)]">Hay un pago por verificar contra el banco (se confirma en Caja).</p>
          ) : null}
          {ticket ? (
            <>
              {puedeReimprimir ? null : (
                <p className="text-sm text-[var(--sec)]">Otra copia la saca quien puede reimprimir comprobantes.</p>
              )}
              <div className="flex justify-center">
                <PapelTicket ticket={ticket} />
              </div>
            </>
          ) : null}
        </div>
      </Dialogo>
      {ticket ? <ImpresionTicket ticket={ticket} /> : null}
    </>
  );
}
