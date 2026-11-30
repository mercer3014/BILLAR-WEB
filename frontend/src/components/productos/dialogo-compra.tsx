'use client';

import { useRef, useState, type FormEvent } from 'react';
import { anularCompraSchema, registrarCompraSchema, type CompraDetalle, type FichaProducto, type ProveedorFicha } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { CLASE_CONTROL_COMPACTO } from '@/components/ui/campo';
import { CampoCodigo, CampoEntero, CampoMonto, CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar, confirmar } from '@/components/ui/dialogo';
import { useInvalidarInventario } from '@/hooks/use-inventario';
import { anularCompra, registrarCompra } from '@/services/inventario.service';
import { fechaHoyLocal } from '@/utils/fecha';
import { formatoBs } from '@/utils/formato';
import { erroresZod, mensajeDe } from './apoyo';

const ID_FORMULARIO = 'formulario-compra';

type Fila = { productoId: string; presentacionId: string; cantidad: string; costo: number | null };

type PropsCompra = {
  proveedores: ProveedorFicha[];
  productos: FichaProducto[];
  onCerrar: () => void;
};

export function DialogoCompra({ proveedores, productos, onCerrar }: PropsCompra) {
  const invalidar = useInvalidarInventario();
  const enCurso = useRef(false);
  const comprables = productos.filter((p) => p.controlaStock && p.estado === 'ACTIVO' && p.tipo !== 'COMBO' && p.tipo !== 'PREPARADO');
  const [proveedorId, setProveedorId] = useState(proveedores.find((p) => p.estado === 'ACTIVO')?.id ?? '');
  const [fecha, setFecha] = useState(fechaHoyLocal);
  const [documento, setDocumento] = useState('');
  const [condicion, setCondicion] = useState<'CONTADO' | 'CREDITO'>('CONTADO');
  const [descuento, setDescuento] = useState<number | null>(null);
  const [filas, setFilas] = useState<Fila[]>([{ productoId: '', presentacionId: '', cantidad: '1', costo: null }]);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);

  const cambiar = (indice: number, parcial: Partial<Fila>) => {
    setFilas((prev) => prev.map((f, i) => (i === indice ? { ...f, ...parcial } : f)));
  };

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (enCurso.current) return;
    const parsed = registrarCompraSchema.safeParse({
      proveedorId,
      numeroDocumento: documento,
      fecha,
      condicion,
      ...(descuento ? { descuento } : {}),
      items: filas
        .filter((f) => f.productoId)
        .map((f) => ({
          productoId: f.productoId,
          ...(f.presentacionId ? { presentacionId: f.presentacionId } : {}),
          cantidad: Number(f.cantidad),
          costoUnitario: f.costo ?? Number.NaN,
        })),
    });
    if (!parsed.success) {
      setErrores(erroresZod(parsed.error.issues));
      return;
    }
    const total = parsed.data.items.reduce((s, i) => s + i.cantidad * i.costoUnitario, 0) - (parsed.data.descuento ?? 0);
    const seguro = await confirmar({
      titulo: 'Registrar compra',
      mensaje: `Entra stock por ${formatoBs(total)}. El costo promedio de cada producto se recalcula.`,
      confirmarTexto: 'Registrar compra',
    });
    if (!seguro) return;
    enCurso.current = true;
    setEnviando(true);
    try {
      await registrarCompra(parsed.data);
      invalidar();
      onCerrar();
    } catch (err) {
      invalidar();
      await avisar({ titulo: 'No se registró la compra', mensaje: mensajeDe(err) });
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
      titulo="Nueva compra"
      mensaje="La cantidad es de la presentación. El stock entra en unidades de venta."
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
            disabled={enviando || comprables.length === 0 || proveedorId === ''}
            aria-busy={enviando}
          >
            Registrar
          </Boton>
        </>
      }
    >
      <form
        id={ID_FORMULARIO}
        noValidate
        className="flex flex-col gap-3"
        onSubmit={(e) => void enviar(e)}
      >
        <div className="grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-6 lg:grid-cols-12 [&>*]:min-w-0">
          <label className="flex flex-col gap-0.5 sm:col-span-3 lg:col-span-4">
            <span className="etiqueta texto-secundario text-[10px] leading-tight">Proveedor</span>
            <select
              className={CLASE_CONTROL_COMPACTO}
              value={proveedorId}
              disabled={enviando}
              onChange={(e) => setProveedorId(e.target.value)}
            >
              {proveedores.filter((p) => p.estado === 'ACTIVO').map((p) => (
                <option key={p.id} value={p.id}>
                  {p.razonSocial}
                </option>
              ))}
            </select>
            {errores.proveedorId ? <span className="text-xs text-[var(--ocupada)]">{errores.proveedorId}</span> : null}
          </label>
          <label className="flex flex-col gap-0.5 sm:col-span-3 lg:col-span-2">
            <span className="etiqueta texto-secundario text-[10px] leading-tight">Fecha</span>
            <input
              className={CLASE_CONTROL_COMPACTO}
              type="date"
              value={fecha}
              disabled={enviando}
              onChange={(e) => setFecha(e.target.value)}
              aria-invalid={Boolean(errores.fecha)}
            />
            {errores.fecha ? <span className="text-xs text-[var(--ocupada)]">{errores.fecha}</span> : null}
          </label>
          <div className="sm:col-span-2 lg:col-span-2">
            <CampoCodigo
              etiqueta="N.º documento"
              valor={documento}
              onCambio={setDocumento}
              mensajeError={errores.numeroDocumento}
              disabled={enviando}
            />
          </div>
          <label className="flex flex-col gap-0.5 sm:col-span-2 lg:col-span-2">
            <span className="etiqueta texto-secundario text-[10px] leading-tight">Condición</span>
            <select
              className={CLASE_CONTROL_COMPACTO}
              value={condicion}
              disabled={enviando}
              onChange={(e) => setCondicion(e.target.value as 'CONTADO' | 'CREDITO')}
            >
              <option value="CONTADO">Contado</option>
              <option value="CREDITO">Crédito</option>
            </select>
          </label>
          <div className="sm:col-span-2 lg:col-span-2">
            <CampoMonto etiqueta="Descuento" valor={descuento} onCambio={setDescuento} mensajeError={errores.descuento} />
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="etiqueta text-[10px] text-[var(--sec)]">Ítems ({filas.length})</span>
            <Boton
              variante="secundario"
              className="!min-h-[34px] !px-3 text-xs [@media(pointer:coarse)]:!min-h-[44px]"
              onClick={() => setFilas((prev) => [...prev, { productoId: '', presentacionId: '', cantidad: '1', costo: null }])}
            >
              + Agregar ítem
            </Boton>
          </div>
          {errores.items ? <p className="text-xs text-[var(--ocupada)]">{errores.items}</p> : null}
          <ul className="flex max-h-[38dvh] flex-col gap-2 overflow-y-auto pr-0.5">
            {filas.map((fila, indice) => {
              const producto = comprables.find((p) => p.id === fila.productoId);
              const tienePres = Boolean(producto && producto.presentaciones.length > 0);
              return (
                <li
                  key={indice}
                  className="grid min-w-0 grid-cols-1 items-end gap-2 border border-[var(--lin)] bg-[var(--bg)]/40 p-2 sm:grid-cols-12 [&>*]:min-w-0"
                >
                  <label className={`flex flex-col gap-0.5 ${tienePres ? 'sm:col-span-4' : 'sm:col-span-6'}`}>
                    <span className="etiqueta texto-secundario text-[10px] leading-tight">Producto</span>
                    <select
                      className={CLASE_CONTROL_COMPACTO}
                      aria-label="Producto"
                      value={fila.productoId}
                      onChange={(e) => cambiar(indice, { productoId: e.target.value, presentacionId: '' })}
                    >
                      <option value="">Elegir producto</option>
                      {comprables.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.codigo} · {p.nombre}
                        </option>
                      ))}
                    </select>
                  </label>
                  {tienePres && producto ? (
                    <label className="flex flex-col gap-0.5 sm:col-span-3">
                      <span className="etiqueta texto-secundario text-[10px] leading-tight">Presentación</span>
                      <select
                        className={CLASE_CONTROL_COMPACTO}
                        aria-label="Presentación"
                        value={fila.presentacionId}
                        onChange={(e) => cambiar(indice, { presentacionId: e.target.value })}
                      >
                        <option value="">Unidad</option>
                        {producto.presentaciones.map((pr) => (
                          <option key={pr.id} value={pr.id}>
                            {pr.nombre} (×{pr.factor})
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                  <div className="sm:col-span-2">
                    <CampoEntero etiqueta="Cant." valor={fila.cantidad} onCambio={(v) => cambiar(indice, { cantidad: v })} />
                  </div>
                  <div className={filas.length > 1 ? (tienePres ? 'sm:col-span-2' : 'sm:col-span-3') : (tienePres ? 'sm:col-span-3' : 'sm:col-span-4')}>
                    <CampoMonto etiqueta="Costo" valor={fila.costo} onCambio={(v) => cambiar(indice, { costo: v })} />
                  </div>
                  {filas.length > 1 ? (
                    <div className="flex justify-end sm:col-span-1">
                      <Boton
                        variante="fantasma"
                        className="!min-h-[40px] !px-2 text-xs [@media(pointer:coarse)]:!min-h-[44px]"
                        onClick={() => setFilas((prev) => prev.filter((_, i) => i !== indice))}
                      >
                        Quitar
                      </Boton>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      </form>
    </Dialogo>
  );
}

type PropsAnular = {
  compra: CompraDetalle;
  onCerrar: () => void;
};

export function DialogoAnularCompra({ compra, onCerrar }: PropsAnular) {
  const invalidar = useInvalidarInventario();
  const enCurso = useRef(false);
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (enCurso.current) return;
    const parsed = anularCompraSchema.safeParse({ motivo });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Escribe el motivo');
      return;
    }
    enCurso.current = true;
    setEnviando(true);
    try {
      await anularCompra(compra.id, parsed.data);
      invalidar();
      onCerrar();
    } catch (err) {
      invalidar();
      await avisar({ titulo: 'No se anuló la compra', mensaje: mensajeDe(err) });
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  };

  return (
    <Dialogo
      abierto
      titulo={`Anular compra N.º ${compra.numero}`}
      mensaje="Se revierte el stock y el costo promedio. La compra queda en el historial."
      onCerrar={() => {
        if (!enCurso.current) onCerrar();
      }}
      acciones={
        <>
          <Boton
            variante="fantasma"
            onClick={() => {
              if (!enCurso.current) onCerrar();
            }}
            disabled={enviando}
          >
            Cancelar
          </Boton>
          <Boton
            variante="primario"
            type="submit"
            form="formulario-anular-compra"
            disabled={enviando}
            aria-busy={enviando}
          >
            Anular compra
          </Boton>
        </>
      }
    >
      <form id="formulario-anular-compra" noValidate onSubmit={(e) => void enviar(e)}>
        <CampoTexto etiqueta="Motivo" valor={motivo} onCambio={setMotivo} variante="textoLibre" mensajeError={error} />
      </form>
    </Dialogo>
  );
}
