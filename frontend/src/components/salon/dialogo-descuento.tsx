'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type FormEvent } from 'react';
import { MAX_MOTIVO, montoDescuento, type TipoDescuentoApi } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { CampoMonto, CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar } from '@/components/ui/dialogo';
import { CLAVE_CUENTA, useInvalidarOperacion } from '@/hooks/use-cuenta';
import { aplicarDescuento } from '@/services/cuentas.service';
import { formatoBs } from '@/utils/formato';

const ID_FORMULARIO = 'formulario-descuento';

type Props = {
  cuentaId: string;
  /** Sin ítem, el descuento es sobre toda la cuenta */
  item: { id: string; descripcion: string } | null;
  /** Importe sobre el que se calcula: el ítem, o lo que falta cobrar de la cuenta */
  base: number;
  /** % máximo del permiso; null = sin límite */
  limite: number | null;
  onCerrar: () => void;
};

export function DialogoDescuento({ cuentaId, item, base, limite, onCerrar }: Props) {
  const queryClient = useQueryClient();
  const invalidar = useInvalidarOperacion();
  const [tipo, setTipo] = useState<TipoDescuentoApi>('PORCENTAJE');
  const [valor, setValor] = useState<number | null>(null);
  const [motivo, setMotivo] = useState('');
  const [errores, setErrores] = useState<{ valor?: string; motivo?: string }>({});
  const [enviando, setEnviando] = useState(false);
  const enCurso = useRef(false);

  const monto = valor !== null && valor > 0 ? montoDescuento(base, tipo, valor) : 0;

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (enCurso.current) return;
    const nuevos: typeof errores = {};
    if (valor === null || valor <= 0) nuevos.valor = 'Escribe un valor mayor que cero.';
    else if (tipo === 'PORCENTAJE' && valor > 100) nuevos.valor = 'Máximo 100 %.';
    else if (monto > base) nuevos.valor = `No puede pasar de ${formatoBs(base)}.`;
    if (motivo.trim().length < 3) nuevos.motivo = 'Escribe el motivo (mínimo 3 letras).';
    setErrores(nuevos);
    if (nuevos.valor || nuevos.motivo || valor === null) return;

    enCurso.current = true;
    setEnviando(true);
    try {
      const detalle = await aplicarDescuento(cuentaId, {
        ...(item ? { itemId: item.id } : {}),
        tipo,
        valor,
        motivo: motivo.trim(),
      });
      queryClient.setQueryData([...CLAVE_CUENTA, cuentaId], detalle);
      invalidar();
      onCerrar();
    } catch (err) {
      invalidar();
      await avisar({ titulo: 'No se aplicó el descuento', mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.' });
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  };

  return (
    <Dialogo
      abierto
      titulo={item ? `Descuento a ${item.descripcion}` : 'Descuento a la cuenta'}
      mensaje={`Se calcula sobre ${formatoBs(base)}, lo que hay en este momento.${
        limite === null ? '' : ` Tu límite es ${limite} %.`
      }`}
      onCerrar={() => {
        if (!enCurso.current) onCerrar();
      }}
      acciones={
        <>
          <Boton variante="fantasma" onClick={onCerrar} disabled={enviando}>
            Volver
          </Boton>
          <Boton type="submit" form={ID_FORMULARIO} variante="primario" disabled={enviando} aria-busy={enviando}>
            {enviando ? 'Aplicando…' : 'Aplicar descuento'}
          </Boton>
        </>
      }
    >
      <form id={ID_FORMULARIO} noValidate onSubmit={(e) => void enviar(e)} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tipo de descuento">
          {(
            [
              ['PORCENTAJE', 'Porcentaje'],
              ['MONTO', 'Monto en Bs'],
            ] as const
          ).map(([id, texto]) => (
            <button
              key={id}
              type="button"
              aria-pressed={tipo === id}
              disabled={enviando}
              onClick={() => {
                setTipo(id);
                setErrores({});
              }}
              className={[
                'min-h-11 border border-[var(--linf)] px-2 text-sm font-semibold',
                tipo === id ? 'bg-[var(--txt)] text-[var(--bg)]' : 'text-[var(--txt)]',
              ].join(' ')}
            >
              {texto}
            </button>
          ))}
        </div>
        <CampoMonto
          etiqueta={tipo === 'PORCENTAJE' ? 'Porcentaje (%)' : 'Monto (Bs)'}
          valor={valor}
          onCambio={(v) => {
            setValor(v);
            setErrores({});
          }}
          mensajeError={errores.valor}
          disabled={enviando}
        />
        <CampoTexto
          etiqueta="Motivo del descuento"
          variante="textoLibre"
          valor={motivo}
          maxLength={MAX_MOTIVO}
          onCambio={(v) => {
            setMotivo(v.slice(0, MAX_MOTIVO));
            setErrores({});
          }}
          mensajeError={errores.motivo}
          autoComplete="off"
          disabled={enviando}
        />
        <p className="flex items-baseline justify-between gap-3 text-sm font-semibold" aria-live="polite">
          <span>Descuenta</span>
          <span className="cifras-lg">{formatoBs(monto)}</span>
        </p>
      </form>
    </Dialogo>
  );
}
