'use client';

import { useRef, useState, type FormEvent } from 'react';
import { CLASES_AJUSTE, ajusteInventarioSchema, type ClaseAjuste, type FichaProducto } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { CampoEntero, CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar, confirmar } from '@/components/ui/dialogo';
import { useInvalidarInventario } from '@/hooks/use-inventario';
import { ajustarStock } from '@/services/inventario.service';
import { CLASE_SELECT, ETIQUETA_AJUSTE, erroresZod, mensajeDe } from './apoyo';

const ID_FORMULARIO = 'formulario-ajuste';

type Props = {
  producto: FichaProducto;
  onCerrar: () => void;
};

export function DialogoAjuste({ producto, onCerrar }: Props) {
  const invalidar = useInvalidarInventario();
  const enCurso = useRef(false);
  const [clase, setClase] = useState<ClaseAjuste>('MERMA');
  const [cantidad, setCantidad] = useState('1');
  const [motivo, setMotivo] = useState('');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (enCurso.current) return;
    const parsed = ajusteInventarioSchema.safeParse({
      productoId: producto.id,
      clase,
      cantidad: Number(cantidad),
      motivo,
    });
    if (!parsed.success) {
      setErrores(erroresZod(parsed.error.issues));
      return;
    }
    const seguro = await confirmar({
      titulo: 'Registrar ajuste',
      mensaje: `${ETIQUETA_AJUSTE[clase]} de ${parsed.data.cantidad} en ${producto.nombre}. ${parsed.data.motivo}`,
      confirmarTexto: 'Registrar',
    });
    if (!seguro) return;
    enCurso.current = true;
    setEnviando(true);
    try {
      await ajustarStock(parsed.data);
      invalidar();
      onCerrar();
    } catch (err) {
      invalidar();
      await avisar({ titulo: 'No se ajustó el stock', mensaje: mensajeDe(err) });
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
      titulo="Ajuste de inventario"
      mensaje={`${producto.nombre}. Stock actual ${producto.stock}.`}
      onCerrar={cerrarSiLibre}
      acciones={
        <>
          <Boton variante="fantasma" onClick={cerrarSiLibre} disabled={enviando}>
            Cancelar
          </Boton>
          <Boton variante="primario" type="submit" form={ID_FORMULARIO} disabled={enviando} aria-busy={enviando}>
            Registrar
          </Boton>
        </>
      }
    >
      <form id={ID_FORMULARIO} noValidate className="flex flex-col gap-4" onSubmit={(e) => void enviar(e)}>
        <label className="flex flex-col gap-1.5">
          <span className="etiqueta texto-secundario">Motivo</span>
          <select className={CLASE_SELECT} value={clase} onChange={(e) => setClase(e.target.value as ClaseAjuste)}>
            {CLASES_AJUSTE.map((c) => (
              <option key={c} value={c}>
                {ETIQUETA_AJUSTE[c]}
              </option>
            ))}
          </select>
        </label>
        <CampoEntero etiqueta="Cantidad" valor={cantidad} onCambio={setCantidad} mensajeError={errores.cantidad} />
        <CampoTexto
          etiqueta="Detalle"
          valor={motivo}
          onCambio={setMotivo}
          variante="textoLibre"
          mensajeError={errores.motivo}
        />
      </form>
    </Dialogo>
  );
}
