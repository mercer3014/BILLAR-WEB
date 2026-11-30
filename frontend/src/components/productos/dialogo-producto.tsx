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
import { CLASE_CONTROL_COMPACTO } from '@/components/ui/campo';
import { CampoCodigo, CampoCodigoBarras, CampoEntero, CampoMonto, CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar, confirmar } from '@/components/ui/dialogo';
import { Icono } from '@/components/ui/icono';
import { SelectorImagen } from '@/components/ui/selector-imagen';
import { useInvalidarInventario } from '@/hooks/use-inventario';
import { actualizarProducto, crearProducto, eliminarProducto } from '@/services/inventario.service';
import { formatoBs } from '@/utils/formato';
import { ETIQUETA_TIPO, erroresZod, esCompuesto, mensajeDe } from './apoyo';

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
  const [vaABarra, setVaABarra] = useState(ficha?.vaABarra ?? false);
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
  const idVaBarra = useId();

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
      vaABarra,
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
      extraAncho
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
        className="grid min-w-0 grid-cols-1 gap-3.5 md:grid-cols-[minmax(0,185px)_minmax(0,1fr)] md:gap-4 [&>*]:min-w-0"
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
        <div className="grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-12 [&>*]:min-w-0">
          <div className="sm:col-span-3">
            <CampoCodigo etiqueta="Código" valor={codigo} onCambio={setCodigo} mensajeError={errores.codigo} disabled={enviando} />
          </div>
          <div className="sm:col-span-4">
            <CampoCodigoBarras
              etiqueta="Código de barras"
              valor={codigoBarras}
              onCambio={setCodigoBarras}
              mensajeError={errores.codigoBarras}
              disabled={enviando}
            />
          </div>
          <div className="sm:col-span-5">
            <CampoTexto etiqueta="Nombre" valor={nombre} onCambio={setNombre} mensajeError={errores.nombre} disabled={enviando} />
          </div>

          <label htmlFor={idCategoria} className="flex flex-col gap-0.5 sm:col-span-4">
            <span className="etiqueta texto-secundario text-[10px] leading-tight">Categoría</span>
            <select
              id={idCategoria}
              className={CLASE_CONTROL_COMPACTO}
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
            {errores.categoriaId ? <span className="text-xs text-[var(--ocupada)]">{errores.categoriaId}</span> : null}
          </label>
          <label htmlFor={idUnidad} className="flex flex-col gap-0.5 sm:col-span-4">
            <span className="etiqueta texto-secundario text-[10px] leading-tight">Unidad</span>
            <select
              id={idUnidad}
              className={CLASE_CONTROL_COMPACTO}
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
          <label htmlFor={idTipo} className="flex flex-col gap-0.5 sm:col-span-4">
            <span className="etiqueta texto-secundario text-[10px] leading-tight">Tipo</span>
            <select
              id={idTipo}
              className={CLASE_CONTROL_COMPACTO}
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

          <div className={ficha ? 'sm:col-span-3' : 'sm:col-span-4'}>
            <CampoMonto etiqueta="Precio venta" valor={precio} onCambio={setPrecio} mensajeError={errores.precio} />
          </div>
          {costoBloqueado && ficha ? (
            <div
              className={`flex flex-col gap-0.5 ${ficha ? 'sm:col-span-3' : 'sm:col-span-4'}`}
              title="Con stock, el costo promedio solo cambia al registrar una compra."
            >
              <span className="etiqueta texto-secundario text-[10px] leading-tight">Costo prom.</span>
              <p className="cifras-sm flex min-h-[40px] items-center border border-[var(--lin)] bg-[var(--ele)] px-2.5 text-[var(--sec)] [@media(pointer:coarse)]:min-h-[44px]">
                {formatoBs(ficha.costo)}
              </p>
            </div>
          ) : (
            <div className={ficha ? 'sm:col-span-3' : 'sm:col-span-4'}>
              <CampoMonto etiqueta="Costo" valor={costo} onCambio={setCosto} mensajeError={errores.costo} />
            </div>
          )}
          <div className={ficha ? 'sm:col-span-3' : 'sm:col-span-4'}>
            <CampoEntero
              etiqueta="Stock mínimo"
              valor={stockMinimo}
              onCambio={setStockMinimo}
              mensajeError={errores.stockMinimo}
            />
          </div>
          {ficha ? (
            <label className="flex flex-col gap-0.5 sm:col-span-3">
              <span className="etiqueta texto-secundario text-[10px] leading-tight">Estado</span>
              <select
                className={CLASE_CONTROL_COMPACTO}
                value={estado}
                onChange={(e) => setEstado(e.target.value as 'ACTIVO' | 'INACTIVO')}
              >
                <option value="ACTIVO">Activo</option>
                <option value="INACTIVO">Inactivo</option>
              </select>
            </label>
          ) : null}

          <div className="sm:col-span-8">
            <CampoTexto
              etiqueta="Descripción (opcional)"
              valor={descripcion}
              onCambio={setDescripcion}
              variante="textoLibre"
              mensajeError={errores.descripcion}
            />
          </div>
          <label
            htmlFor={idControlStock}
            className="flex min-h-[40px] items-center gap-2 self-end border border-[var(--lin)] bg-[var(--bg)] px-2.5 text-xs font-medium sm:col-span-4 [@media(pointer:coarse)]:min-h-[44px]"
            title={compuesto ? 'El stock se descuenta de cada componente' : undefined}
          >
            <input
              id={idControlStock}
              type="checkbox"
              className="size-4 shrink-0"
              checked={compuesto ? false : controlaStock}
              disabled={compuesto || enviando}
              onChange={(e) => setControlaStock(e.target.checked)}
            />
            <span className="truncate">{compuesto ? 'Stock por componentes' : 'Controla stock'}</span>
          </label>
          <label
            htmlFor={idVaBarra}
            className="flex min-h-[40px] items-center gap-2 self-end border border-[var(--lin)] bg-[var(--bg)] px-2.5 text-xs font-medium sm:col-span-4 [@media(pointer:coarse)]:min-h-[44px]"
          >
            <input
              id={idVaBarra}
              type="checkbox"
              className="size-4 shrink-0"
              checked={vaABarra}
              disabled={enviando}
              onChange={(e) => setVaABarra(e.target.checked)}
            />
            <span className="truncate">Va a barra (comanda)</span>
          </label>

          {compuesto ? (
            <fieldset className="flex flex-col gap-2 border border-[var(--lin)] p-2.5 sm:col-span-12">
              <div className="flex items-center justify-between gap-2">
                <legend className="etiqueta text-[10px] text-[var(--sec)]">Componentes ({componentes.length})</legend>
                <Boton
                  variante="secundario"
                  className="!min-h-[34px] !px-2.5 text-xs [@media(pointer:coarse)]:!min-h-[44px]"
                  onClick={() => setComponentes((prev) => [...prev, { productoId: '', cantidad: '1' }])}
                >
                  + Agregar
                </Boton>
              </div>
              {componentes.length > 0 ? (
                <div className="flex max-h-32 flex-col gap-2 overflow-y-auto pr-1">
                  {componentes.map((fila, indice) => (
                    <div key={`${fila.productoId}-${indice}`} className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[minmax(0,1fr)_6rem_auto] [&>*]:min-w-0">
                      <select
                        className={CLASE_CONTROL_COMPACTO}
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
                        etiqueta="Cant."
                        valor={fila.cantidad}
                        onCambio={(v) => setComponentes((prev) => prev.map((c, i) => (i === indice ? { ...c, cantidad: v } : c)))}
                      />
                      <Boton
                        variante="fantasma"
                        className="!min-h-[40px] !px-2 [@media(pointer:coarse)]:!min-h-[44px]"
                        onClick={() => setComponentes((prev) => prev.filter((_, i) => i !== indice))}
                      >
                        Quitar
                      </Boton>
                    </div>
                  ))}
                </div>
              ) : null}
              {errores.componentes ? <p className="text-xs text-[var(--ocupada)]">{errores.componentes}</p> : null}
            </fieldset>
          ) : null}

          {/* Presentaciones plegadas por defecto para no alargar el diálogo */}
          <details
            open={presentaciones.length > 0 || Boolean(errores.presentaciones)}
            className="group border border-[var(--lin)] sm:col-span-12"
          >
            <summary className="flex min-h-[38px] cursor-pointer list-none items-center justify-between px-3 text-xs font-semibold [@media(pointer:coarse)]:min-h-[44px]">
              <span>
                Se compra por (presentaciones opcionales{presentaciones.length > 0 ? ` · ${presentaciones.length}` : ''})
              </span>
              <Icono nombre="chevron-abajo" tamano={15} className="text-[var(--sec)] group-open:rotate-180" />
            </summary>
            <div className="flex flex-col gap-2 border-t border-[var(--lin)] p-2.5">
              {presentaciones.map((fila, indice) => (
                <div key={indice} className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[minmax(0,1fr)_6rem_auto] [&>*]:min-w-0">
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
                  <Boton
                    variante="fantasma"
                    className="!min-h-[40px] !px-2 [@media(pointer:coarse)]:!min-h-[44px]"
                    onClick={() => setPresentaciones((prev) => prev.filter((_, i) => i !== indice))}
                  >
                    Quitar
                  </Boton>
                </div>
              ))}
              <Boton
                variante="secundario"
                className="self-start !min-h-[36px] !px-3 text-xs [@media(pointer:coarse)]:!min-h-[44px]"
                onClick={() => setPresentaciones((prev) => [...prev, { nombre: '', factor: '1' }])}
              >
                Agregar presentación
              </Boton>
              {errores.presentaciones ? <p className="text-xs text-[var(--ocupada)]">{errores.presentaciones}</p> : null}
            </div>
          </details>
        </div>
      </form>
    </Dialogo>
  );
}
