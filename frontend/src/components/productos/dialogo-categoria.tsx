'use client';

import { useRef, useState, type FormEvent } from 'react';
import { guardarCategoriaSchema, type CategoriaProductoApi } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { CampoEntero, CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar, confirmar } from '@/components/ui/dialogo';
import { useInvalidarInventario } from '@/hooks/use-inventario';
import { actualizarCategoria, crearCategoria, eliminarCategoria } from '@/services/inventario.service';
import { erroresZod, mensajeDe } from './apoyo';

const ID_FORMULARIO = 'formulario-categoria';

type Props = {
  categorias: CategoriaProductoApi[];
  onCerrar: () => void;
};

export function DialogoCategoria({ categorias, onCerrar }: Props) {
  const invalidar = useInvalidarInventario();
  const enCurso = useRef(false);
  const [editando, setEditando] = useState<CategoriaProductoApi | null>(null);
  const [nombre, setNombre] = useState('');
  const [orden, setOrden] = useState('');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);

  const limpiar = () => {
    setEditando(null);
    setNombre('');
    setOrden('');
    setErrores({});
  };

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (enCurso.current) return;
    const parsed = guardarCategoriaSchema.safeParse({
      nombre,
      ...(orden.trim() ? { orden: Number(orden) } : {}),
    });
    if (!parsed.success) {
      setErrores(erroresZod(parsed.error.issues));
      return;
    }
    enCurso.current = true;
    setEnviando(true);
    try {
      if (editando) await actualizarCategoria(editando.id, parsed.data);
      else await crearCategoria(parsed.data);
      invalidar();
      limpiar();
    } catch (err) {
      invalidar();
      await avisar({ titulo: 'No se guardó la categoría', mensaje: mensajeDe(err) });
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  };

  const quitar = async (categoria: CategoriaProductoApi) => {
    const seguro = await confirmar({
      titulo: 'Eliminar categoría',
      mensaje: `Se eliminará «${categoria.nombre}» si no tiene productos.`,
      confirmarTexto: 'Eliminar',
    });
    if (!seguro) return;
    try {
      await eliminarCategoria(categoria.id);
      invalidar();
      if (editando?.id === categoria.id) limpiar();
    } catch (err) {
      invalidar();
      await avisar({ titulo: 'No se eliminó', mensaje: mensajeDe(err) });
    }
  };

  return (
    <Dialogo
      abierto
      amplio
      titulo="Categorías"
      mensaje="El salón agrupa el consumo con estas categorías."
      onCerrar={() => {
        if (!enCurso.current) onCerrar();
      }}
      acciones={
        <Boton
          variante="fantasma"
          onClick={() => {
            if (!enCurso.current) onCerrar();
          }}
          disabled={enviando}
        >
          Cerrar
        </Boton>
      }
    >
      <form
        id={ID_FORMULARIO}
        noValidate
        className="mb-3 grid grid-cols-1 items-end gap-2.5 sm:grid-cols-[1fr_5.5rem_auto]"
        onSubmit={(e) => void enviar(e)}
      >
        <CampoTexto etiqueta="Nombre" valor={nombre} onCambio={setNombre} mensajeError={errores.nombre} />
        <CampoEntero etiqueta="Orden" valor={orden} onCambio={setOrden} mensajeError={errores.orden} />
        <div className="flex flex-wrap gap-1.5">
          <Boton
            variante="primario"
            type="submit"
            form={ID_FORMULARIO}
            className="!min-h-[40px] !px-3.5 [@media(pointer:coarse)]:!min-h-[44px]"
            disabled={enviando}
          >
            {editando ? 'Guardar' : 'Agregar'}
          </Boton>
          {editando ? (
            <Boton
              variante="fantasma"
              className="!min-h-[40px] !px-2.5 [@media(pointer:coarse)]:!min-h-[44px]"
              onClick={limpiar}
            >
              Cancelar
            </Boton>
          ) : null}
        </div>
      </form>
      <ul className="grid max-h-[42dvh] grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
        {categorias.length === 0 ? <li className="text-sm text-[var(--sec)]">Todavía no hay categorías.</li> : null}
        {categorias.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-2 border border-[var(--lin)] px-2.5 py-1.5 text-sm">
            <span className="min-w-0 truncate">
              <strong className="font-semibold">{c.nombre}</strong>
              <span className="ml-1.5 text-xs text-[var(--sec)]">#{c.orden}</span>
            </span>
            <span className="flex shrink-0 gap-1">
              <Boton
                variante="secundario"
                className="!min-h-[34px] !px-2.5 text-xs [@media(pointer:coarse)]:!min-h-[44px]"
                aria-label={`Editar categoría ${c.nombre}`}
                onClick={() => {
                  setEditando(c);
                  setNombre(c.nombre);
                  setOrden(String(c.orden));
                }}
              >
                Editar
              </Boton>
              <Boton
                variante="fantasma"
                className="!min-h-[34px] !px-2 text-xs [@media(pointer:coarse)]:!min-h-[44px]"
                aria-label={`Eliminar categoría ${c.nombre}`}
                onClick={() => void quitar(c)}
              >
                Eliminar
              </Boton>
            </span>
          </li>
        ))}
      </ul>
    </Dialogo>
  );
}
