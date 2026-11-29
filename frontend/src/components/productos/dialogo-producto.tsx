'use client';

import { useId, useRef, useState, type FormEvent } from 'react';
import {
  actualizarProductoSchema,
  crearProductoSchema,
  TIPOS_PRODUCTO,
  type CategoriaProductoApi,
  type FichaProducto,
  type TipoProductoApi,
  type UnidadMedidaApi,
} from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { CampoCodigo, CampoCodigoBarras, CampoEntero, CampoMonto, CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar, confirmar } from '@/components/ui/dialogo';
import { SelectorImagen } from '@/components/ui/selector-imagen';
import { useInvalidarInventario } from '@/hooks/use-inventario';
import { actualizarProducto, crearProducto, eliminarProducto } from '@/services/inventario.service';
import { formatoBs } from '@/utils/formato';
import { CLASE_SELECT, ETIQUETA_TIPO, erroresZod, esCompuesto, mensajeDe } from './apoyo';

const ID_FORMULARIO = 'formulario-producto';

type FilaComponente = { productoId: string; cantidad: string };
type FilaPresentacion = { nombre: string; factor: string };

type Props = {
  ficha: FichaProducto | null;
  categorias: CategoriaProductoApi[];
  unidades: UnidadMedidaApi[];
  productos: FichaProducto[];
  onCerrar: () => void;
};

export function DialogoProducto({ ficha, categorias, unidades, productos, onCerrar }: Props) {
  const invalidar = useInvalidarInventario();
  const enCurso = useRef(false);
  const [codigo, setCodigo] = useState(ficha?.codigo ?? '');
  const [codigoBarras, setCodigoBarras] = useState(ficha?.codigoBarras ?? '');
  const [nombre, setNombre] = useState(ficha?.nombre ?? '');
  const [descripcion, setDescripcion] = useState(ficha?.descripcion ?? '');
  const [categoriaId, setCategoriaId] = useState(ficha?.categoria.id ?? categorias[0]?.id ?? '');
  const [unidadId, setUnidadId] = useState(ficha?.unidad.id ?? unidades[0]?.id ?? '');
  const [tipo, setTipo] = useState<TipoProductoApi>(ficha?.tipo ?? 'SIMPLE');
  const [precio, setPrecio] = useState<number | null>(ficha?.precio ?? null);
  const [costo, setCosto] = useState<number | null>(ficha && ficha.stock === 0 ? ficha.costo : null);
  const [controlaStock, setControlaStock] = useState(ficha?.controlaStock ?? true);
  const [stockMinimo, setStockMinimo] = useState(ficha ? String(ficha.stockMinimo) : '0');
  const [estado, setEstado] = useState<'ACTIVO' | 'INACTIVO'>(ficha?.estado ?? 'ACTIVO');
  const [imagenId, setImagenId] = useState<string | null>(ficha?.imagenId ?? null);
  const [vistaImagen, setVistaImagen] = useState<string | null>(ficha?.imagenUrl ?? ficha?.imagen ?? null);
  const [componentes, setComponentes] = useState<FilaComponente[]>(
    ficha?.componentes.map((c) => ({ productoId: c.productoId, cantidad: String(c.cantidad) })) ?? [],
  );
  const [presentaciones, setPresentaciones] = useState<FilaPresentacion[]>(
    ficha?.presentaciones.map((p) => ({ nombre: p.nombre, factor: String(p.factor) })) ?? [],
  );
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  const idCategoria = useId();
  const idUnidad = useId();
  const idTipo = useId();
  const idControlStock = useId();

  const compuesto = esCompuesto(tipo);
  const costoBloqueado = ficha != null && ficha.stock > 0;
  const candidatos = productos.filter((p) => p.id !== ficha?.id && p.estado === 'ACTIVO' && !esCompuesto(p.tipo));

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (enCurso.current) return;
    const base = {
      codigo,
      codigoBarras,
      nombre,
      descripcion,
      categoriaId,
      unidadMedidaId: unidadId,
      tipo,
      precio: precio ?? Number.NaN,
      controlaStock: compuesto ? false : controlaStock,
      stockMinimo: Number(stockMinimo || '0'),
      componentes: compuesto
        ? componentes
            .filter((c) => c.productoId)
            .map((c) => ({ productoId: c.productoId, cantidad: Number(c.cantidad) }))
        : [],
      presentaciones: presentaciones
        .filter((p) => p.nombre.trim())
        .map((p) => ({ nombre: p.nombre, factor: Number(p.factor) })),
      imagenId: imagenId ?? null,
    };
    const parsed = ficha
      ? actualizarProductoSchema.safeParse({
          ...base,
          estado,
          version: ficha.version,
          ...(costoBloqueado || costo == null ? {} : { costo }),
        })
      : crearProductoSchema.safeParse({ ...base, costo: costo ?? Number.NaN });
    if (!parsed.success) {
      setErrores(erroresZod(parsed.error.issues));
      return;
    }
    setErrores({});
    enCurso.current = true;
    setEnviando(true);
    try {
      if (ficha && parsed.data && 'version' in parsed.data) await actualizarProducto(ficha.id, parsed.data);
      else if (!ficha && parsed.data && !('version' in parsed.data)) await crearProducto(parsed.data);
      invalidar();
      onCerrar();
    } catch (err) {
      invalidar();
      await avisar({ titulo: ficha ? 'No se guardó el producto' : 'No se creó el producto', mensaje: mensajeDe(err) });
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  };

  const eliminar = async () => {
    if (!ficha || enCurso.current) return;
    const seguro = await confirmar({
      titulo: 'Eliminar producto',
      mensaje: `${ficha.nombre} dejará de verse en el catálogo. El historial de stock se conserva.`,
      confirmarTexto: 'Eliminar',
    });
    if (!seguro) return;
    enCurso.current = true;
    setEnviando(true);
    try {
      await eliminarProducto(ficha.id, ficha.version);
      invalidar();
      onCerrar();
    } catch (err) {
      invalidar();
      await avisar({ titulo: 'No se eliminó', mensaje: mensajeDe(err) });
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
      amplio
      titulo={ficha ? 'Editar producto' : 'Nuevo producto'}
      mensaje={ficha ? `${ficha.codigo} · versión ${ficha.version}` : 'El código es único en esta sucursal.'}
      onCerrar={cerrarSiLibre}
      acciones={
        <>
          {ficha ? (
            <Boton variante="fantasma" onClick={() => void eliminar()} disabled={enviando}>
              Eliminar
            </Boton>
          ) : null}
          <Boton variante="fantasma" onClick={cerrarSiLibre} disabled={enviando}>
            Cancelar
          </Boton>
          <Boton
            variante="primario"
            type="submit"
            form={ID_FORMULARIO}
            disabled={enviando || categorias.length === 0}
            aria-busy={enviando}
          >
            Guardar
          </Boton>
        </>
      }
    >
      <form
        id={ID_FORMULARIO}
        noValidate
        className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(200px,240px)_1fr] lg:gap-6"
        onSubmit={(e) => void enviar(e)}
      >
        <SelectorImagen
          uso="producto"
          imagenId={imagenId}
          vistaPrevia={vistaImagen}
          deshabilitado={enviando}
          onCambio={(id, vista) => {
            setImagenId(id);
            setVistaImagen(vista);
          }}
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="sm:col-span-1 lg:col-span-1">
        <CampoCodigo etiqueta="Código" valor={codigo} onCambio={setCodigo} mensajeError={errores.codigo} disabled={enviando} />
        </div>
        <div className="sm:col-span-1 lg:col-span-1">
        <CampoCodigoBarras
          etiqueta="Código de barras"
          valor={codigoBarras}
          onCambio={setCodigoBarras}
          mensajeError={errores.codigoBarras}
          disabled={enviando}
        />
        </div>
        <div className="sm:col-span-2 lg:col-span-6">
        <CampoTexto etiqueta="Nombre" valor={nombre} onCambio={setNombre} mensajeError={errores.nombre} disabled={enviando} />
        </div>
        <div className="sm:col-span-2 lg:col-span-6">
        <CampoTexto
          etiqueta="Descripción"
          valor={descripcion}
          onCambio={setDescripcion}
          variante="textoLibre"
          mensajeError={errores.descripcion}
        />
        </div>
        <label htmlFor={idCategoria} className="flex flex-col gap-1.5 sm:col-span-1 lg:col-span-2">
          <span className="etiqueta texto-secundario">Categoría</span>
          <select
            id={idCategoria}
            className={CLASE_SELECT}
            disabled={enviando}
            value={categoriaId}
            onChange={(e) => setCategoriaId(e.target.value)}
          >
            {categorias.length === 0 ? <option value="">Sin categorías</option> : null}
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
          {errores.categoriaId ? <span className="text-sm text-[var(--ocupada)]">{errores.categoriaId}</span> : null}
        </label>
        <label htmlFor={idUnidad} className="flex flex-col gap-1.5 sm:col-span-1 lg:col-span-2">
          <span className="etiqueta texto-secundario">Unidad</span>
          <select
            id={idUnidad}
            className={CLASE_SELECT}
            disabled={enviando}
            value={unidadId}
            onChange={(e) => setUnidadId(e.target.value)}
          >
            {unidades.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nombre} ({u.abreviatura})
              </option>
            ))}
          </select>
        </label>
        <label htmlFor={idTipo} className="flex flex-col gap-1.5 sm:col-span-1 lg:col-span-2">
          <span className="etiqueta texto-secundario">Tipo</span>
          <select
            id={idTipo}
            className={CLASE_SELECT}
            disabled={enviando}
            value={tipo}
            onChange={(e) => setTipo(e.target.value as TipoProductoApi)}
          >
            {TIPOS_PRODUCTO.map((t) => (
              <option key={t} value={t}>
                {ETIQUETA_TIPO[t]}
              </option>
            ))}
          </select>
        </label>
        <div className="sm:col-span-1 lg:col-span-2">
        <CampoMonto etiqueta="Precio de venta" valor={precio} onCambio={setPrecio} mensajeError={errores.precio} />
        </div>
        {costoBloqueado && ficha ? (
          <p className="text-sm text-[var(--sec)] sm:col-span-2 lg:col-span-6">
            Costo promedio {formatoBs(ficha.costo)}. Con stock, solo cambia al registrar una compra.
          </p>
        ) : (
          <div className="sm:col-span-1 lg:col-span-2">
          <CampoMonto etiqueta="Costo" valor={costo} onCambio={setCosto} mensajeError={errores.costo} />
          </div>
        )}
        <div className="sm:col-span-1 lg:col-span-2">
        <CampoEntero
          etiqueta="Stock mínimo"
          valor={stockMinimo}
          onCambio={setStockMinimo}
          mensajeError={errores.stockMinimo}
        />
        </div>
        <label htmlFor={idControlStock} className="flex min-h-[44px] items-center gap-3 sm:col-span-2 lg:col-span-6">
          <input
            id={idControlStock}
            type="checkbox"
            className="size-5"
            checked={compuesto ? false : controlaStock}
            disabled={compuesto || enviando}
            onChange={(e) => setControlaStock(e.target.checked)}
          />
          <span>{compuesto ? 'El stock sale de los componentes' : 'Controla stock'}</span>
        </label>
        {ficha ? (
          <label className="flex flex-col gap-1.5 sm:col-span-1 lg:col-span-2">
            <span className="etiqueta texto-secundario">Estado</span>
            <select
              className={CLASE_SELECT}
              value={estado}
              onChange={(e) => setEstado(e.target.value as 'ACTIVO' | 'INACTIVO')}
            >
              <option value="ACTIVO">Activo</option>
              <option value="INACTIVO">Inactivo</option>
            </select>
          </label>
        ) : null}
        {compuesto ? (
          <fieldset className="flex flex-col gap-3 border border-[var(--lin)] p-3 sm:col-span-2 lg:col-span-6">
            <legend className="etiqueta px-1">Componentes</legend>
            {componentes.map((fila, indice) => (
              <div key={`${fila.productoId}-${indice}`} className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[1fr_7rem_auto]">
                <select
                  className={CLASE_SELECT}
                  aria-label="Componente"
                  value={fila.productoId}
                  onChange={(e) =>
                    setComponentes((prev) => prev.map((c, i) => (i === indice ? { ...c, productoId: e.target.value } : c)))
                  }
                >
                  <option value="">Elegir producto</option>
                  {candidatos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.codigo} · {p.nombre}
                    </option>
                  ))}
                </select>
                <CampoEntero
                  etiqueta="Cantidad"
                  valor={fila.cantidad}
                  onCambio={(v) => setComponentes((prev) => prev.map((c, i) => (i === indice ? { ...c, cantidad: v } : c)))}
                />
                <Boton
                  variante="fantasma"
                  onClick={() => setComponentes((prev) => prev.filter((_, i) => i !== indice))}
                >
                  Quitar
                </Boton>
              </div>
            ))}
            <Boton variante="secundario" onClick={() => setComponentes((prev) => [...prev, { productoId: '', cantidad: '1' }])}>
              Agregar componente
            </Boton>
            {errores.componentes ? <p className="text-sm text-[var(--ocupada)]">{errores.componentes}</p> : null}
          </fieldset>
        ) : null}
        <fieldset className="flex flex-col gap-3 border border-[var(--lin)] p-3 sm:col-span-2 lg:col-span-6">
          <legend className="etiqueta px-1">Se compra por</legend>
          {presentaciones.map((fila, indice) => (
            <div key={indice} className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[1fr_7rem_auto]">
              <CampoTexto
                etiqueta="Presentación"
                valor={fila.nombre}
                onCambio={(v) => setPresentaciones((prev) => prev.map((p, i) => (i === indice ? { ...p, nombre: v } : p)))}
              />
              <CampoEntero
                etiqueta="Unidades"
                valor={fila.factor}
                onCambio={(v) => setPresentaciones((prev) => prev.map((p, i) => (i === indice ? { ...p, factor: v } : p)))}
              />
              <Boton variante="fantasma" onClick={() => setPresentaciones((prev) => prev.filter((_, i) => i !== indice))}>
                Quitar
              </Boton>
            </div>
          ))}
          <Boton
            variante="secundario"
            onClick={() => setPresentaciones((prev) => [...prev, { nombre: '', factor: '1' }])}
          >
            Agregar presentación
          </Boton>
          {errores.presentaciones ? <p className="text-sm text-[var(--ocupada)]">{errores.presentaciones}</p> : null}
        </fieldset>
        </div>
      </form>
    </Dialogo>
  );
}
