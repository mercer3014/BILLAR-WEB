'use client';

import { useRef, useState, type FormEvent } from 'react';
import { guardarProveedorSchema, type FichaProducto, type ProveedorFicha } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { CampoCorreo, CampoDocumento, CampoEntero, CampoMonto, CampoTelefono, CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar, confirmar } from '@/components/ui/dialogo';
import { useInvalidarInventario } from '@/hooks/use-inventario';
import { actualizarProveedor, crearProveedor, eliminarProveedor } from '@/services/inventario.service';
import { CLASE_SELECT, erroresZod, mensajeDe } from './apoyo';

const ID_FORMULARIO = 'formulario-proveedor';

type Fila = { productoId: string; costo: number | null };

type Props = {
  proveedor: ProveedorFicha | null;
  productos: FichaProducto[];
  onCerrar: () => void;
};

export function DialogoProveedor({ proveedor, productos, onCerrar }: Props) {
  const invalidar = useInvalidarInventario();
  const enCurso = useRef(false);
  const [razonSocial, setRazonSocial] = useState(proveedor?.razonSocial ?? '');
  const [nit, setNit] = useState(proveedor?.nit ?? '');
  const [contacto, setContacto] = useState(proveedor?.contacto ?? '');
  const [telefono, setTelefono] = useState(proveedor?.telefono ?? '');
  const [correo, setCorreo] = useState(proveedor?.correo ?? '');
  const [direccion, setDireccion] = useState(proveedor?.direccion ?? '');
  const [diasCredito, setDiasCredito] = useState(proveedor ? String(proveedor.diasCredito) : '0');
  const [filas, setFilas] = useState<Fila[]>(
    proveedor?.productos.map((p) => ({ productoId: p.productoId, costo: p.costoReferencial })) ?? [],
  );
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (enCurso.current) return;
    const parsed = guardarProveedorSchema.safeParse({
      razonSocial,
      nit,
      contacto,
      telefono,
      correo,
      direccion,
      diasCredito: Number(diasCredito || '0'),
      productos: filas
        .filter((f) => f.productoId)
        .map((f) => ({ productoId: f.productoId, costoReferencial: f.costo ?? Number.NaN })),
    });
    if (!parsed.success) {
      setErrores(erroresZod(parsed.error.issues));
      return;
    }
    enCurso.current = true;
    setEnviando(true);
    try {
      if (proveedor) await actualizarProveedor(proveedor.id, parsed.data);
      else await crearProveedor(parsed.data);
      invalidar();
      onCerrar();
    } catch (err) {
      invalidar();
      await avisar({ titulo: 'No se guardó el proveedor', mensaje: mensajeDe(err) });
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  };

  const eliminar = async () => {
    if (!proveedor) return;
    const seguro = await confirmar({
      titulo: 'Eliminar proveedor',
      mensaje: `${proveedor.razonSocial} dejará de aparecer en las compras nuevas.`,
      confirmarTexto: 'Eliminar',
    });
    if (!seguro) return;
    try {
      await eliminarProveedor(proveedor.id);
      invalidar();
      onCerrar();
    } catch (err) {
      invalidar();
      await avisar({ titulo: 'No se eliminó', mensaje: mensajeDe(err) });
    }
  };

  const cerrarSiLibre = () => {
    if (!enCurso.current) onCerrar();
  };

  return (
    <Dialogo
      abierto
      amplio
      titulo={proveedor ? 'Editar proveedor' : 'Nuevo proveedor'}
      mensaje="Los datos son de esta sucursal."
      onCerrar={cerrarSiLibre}
      acciones={
        <>
          {proveedor ? (
            <Boton variante="fantasma" onClick={() => void eliminar()} disabled={enviando}>
              Eliminar
            </Boton>
          ) : null}
          <Boton variante="fantasma" onClick={cerrarSiLibre} disabled={enviando}>
            Cancelar
          </Boton>
          <Boton variante="primario" type="submit" form={ID_FORMULARIO} disabled={enviando} aria-busy={enviando}>
            Guardar
          </Boton>
        </>
      }
    >
      <form id={ID_FORMULARIO} noValidate className="flex flex-col gap-4" onSubmit={(e) => void enviar(e)}>
        <CampoTexto
          etiqueta="Razón social"
          variante="textoLibre"
          valor={razonSocial}
          onCambio={setRazonSocial}
          mensajeError={errores.razonSocial}
        />
        <CampoDocumento etiqueta="NIT" documento={nit} onCambioDocumento={setNit} mensajeErrorDocumento={errores.nit} />
        <CampoTexto etiqueta="Contacto" valor={contacto} onCambio={setContacto} mensajeError={errores.contacto} />
        <CampoTelefono etiqueta="Teléfono" valor={telefono} onCambio={setTelefono} mensajeError={errores.telefono} />
        <CampoCorreo etiqueta="Correo" valor={correo} onCambio={setCorreo} mensajeError={errores.correo} />
        <CampoTexto
          etiqueta="Dirección"
          valor={direccion}
          onCambio={setDireccion}
          variante="textoLibre"
          mensajeError={errores.direccion}
        />
        <CampoEntero etiqueta="Días de crédito" valor={diasCredito} onCambio={setDiasCredito} mensajeError={errores.diasCredito} />
        <fieldset className="flex flex-col gap-3 border border-[var(--lin)] p-3">
          <legend className="etiqueta px-1">Productos que provee</legend>
          {errores.productos ? <p className="text-sm text-[var(--ocupada)]">{errores.productos}</p> : null}
          {filas.map((fila, indice) => (
            <div key={indice} className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[1fr_9rem_auto]">
              <select
                className={CLASE_SELECT}
                aria-label="Producto"
                value={fila.productoId}
                onChange={(e) =>
                  setFilas((prev) => prev.map((f, i) => (i === indice ? { ...f, productoId: e.target.value } : f)))
                }
              >
                <option value="">Elegir producto</option>
                {productos
                  .filter((p) => p.estado === 'ACTIVO')
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre}
                    </option>
                  ))}
              </select>
              <CampoMonto
                etiqueta="Costo"
                valor={fila.costo}
                onCambio={(v) => setFilas((prev) => prev.map((f, i) => (i === indice ? { ...f, costo: v } : f)))}
              />
              <Boton variante="fantasma" onClick={() => setFilas((prev) => prev.filter((_, i) => i !== indice))}>
                Quitar
              </Boton>
            </div>
          ))}
          <Boton variante="secundario" onClick={() => setFilas((prev) => [...prev, { productoId: '', costo: null }])}>
            Agregar producto
          </Boton>
        </fieldset>
      </form>
    </Dialogo>
  );
}
