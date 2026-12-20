'use client';

import { useMemo, useRef, useState, type FormEvent } from 'react';
import { conteoInventarioSchema, type FichaProducto } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { CampoEntero, CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar, confirmar } from '@/components/ui/dialogo';
import { useInvalidarInventario } from '@/hooks/use-inventario';
import { registrarConteo } from '@/services/inventario.service';
import { formatoStock, mensajeDe, normalizar } from './apoyo';

const ID_FORMULARIO = 'formulario-conteo';

type Props = {
  productos: FichaProducto[];
  onCerrar: () => void;
};

export function DialogoConteo({ productos, onCerrar }: Props) {
  const invalidar = useInvalidarInventario();
  const enCurso = useRef(false);
  const contables = useMemo(
    () => productos.filter((p) => p.controlaStock && p.estado === 'ACTIVO'),
    [productos],
  );
  const [contados, setContados] = useState<Record<string, string>>(() =>
    Object.fromEntries(contables.map((p) => [p.id, String(Math.trunc(p.stock))])),
  );
  const [observacion, setObservacion] = useState('');
  const [buscar, setBuscar] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const texto = normalizar(buscar);
  const visibles = contables.filter(
    (p) => !texto || normalizar(p.nombre).includes(texto) || normalizar(p.codigo).includes(texto),
  );

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (enCurso.current) return;
    const parsed = conteoInventarioSchema.safeParse({
      ...(observacion.trim() ? { observacion } : {}),
      lineas: contables.map((p) => ({ productoId: p.id, stockContado: Number(contados[p.id] ?? '') })),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Revisa las cantidades');
      return;
    }
    const cambios = parsed.data.lineas.filter((l) => {
      const producto = contables.find((p) => p.id === l.productoId);
      return producto != null && l.stockContado !== Math.trunc(producto.stock);
    }).length;
    const seguro = await confirmar({
      titulo: 'Confirmar conteo',
      mensaje:
        cambios === 0
          ? 'El conteo coincide con el sistema. No habrá ajustes.'
          : `Se ajustará el stock de ${cambios} producto${cambios === 1 ? '' : 's'} a lo contado.`,
      confirmarTexto: 'Confirmar conteo',
    });
    if (!seguro) return;
    enCurso.current = true;
    setEnviando(true);
    try {
      await registrarConteo(parsed.data);
      invalidar();
      onCerrar();
    } catch (err) {
      invalidar();
      await avisar({ titulo: 'No se guardó el conteo', mensaje: mensajeDe(err) });
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  };

  const cerrarSiLibre = () => {
    if (!enCurso.current) onCerrar();
  };

  return (
    <Dialogo
      abierto
      extraAncho
      titulo="Conteo físico"
      mensaje="Escribe lo que hay en la estantería. La diferencia queda en el kardex."
      onCerrar={cerrarSiLibre}
      acciones={
        <>
          <Boton variante="fantasma" onClick={cerrarSiLibre} disabled={enviando}>
            Cancelar
          </Boton>
          <Boton
            variante="primario"
            type="submit"
            form={ID_FORMULARIO}
            disabled={enviando || contables.length === 0}
            aria-busy={enviando}
          >
            Guardar conteo
          </Boton>
        </>
      }
    >
      {contables.length === 0 ? (
        <p className="text-sm text-[var(--sec)]">No hay productos que controlen stock.</p>
      ) : (
        <form id={ID_FORMULARIO} noValidate className="flex flex-col gap-2.5" onSubmit={(e) => void enviar(e)}>
          <div className="grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-2 [&>*]:min-w-0">
            <CampoTexto etiqueta="Buscar" valor={buscar} onCambio={setBuscar} />
            <CampoTexto etiqueta="Observación" valor={observacion} onCambio={setObservacion} variante="textoLibre" />
          </div>
          {error ? <p className="text-xs text-[var(--ocupada)]">{error}</p> : null}
          <ul className="grid max-h-[46dvh] min-w-0 grid-cols-1 gap-2 overflow-y-auto pr-0.5 sm:grid-cols-2 [&>*]:min-w-0">
            {visibles.map((p) => (
              <li
                key={p.id}
                className="grid grid-cols-1 items-end gap-2 rounded-md border border-[var(--lin)] px-2.5 py-1.5 min-[420px]:grid-cols-[minmax(0,1fr)_6.5rem]"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{p.nombre}</p>
                  <p className="truncate text-xs text-[var(--sec)]">
                    {p.codigo} · sistema {formatoStock(p.stock)}
                  </p>
                </div>
                <CampoEntero
                  etiqueta="Contado"
                  valor={contados[p.id] ?? ''}
                  onCambio={(v) => setContados((prev) => ({ ...prev, [p.id]: v }))}
                />
              </li>
            ))}
          </ul>
        </form>
      )}
    </Dialogo>
  );
}
