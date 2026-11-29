'use client';

import { useId, useRef, useState, type FormEvent } from 'react';
import {
  crearClienteSchema,
  type ClienteDetalle,
  type TipoClienteApi,
  type TipoDocumentoClienteApi,
} from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import {
  CampoCorreo,
  CampoDocumento,
  CampoMonto,
  CampoTelefono,
  CampoTexto,
} from '@/components/ui/campos';
import { Dialogo, avisar } from '@/components/ui/dialogo';
import { useInvalidarClientesYReservas } from '@/hooks/use-clientes';
import { actualizarCliente, crearCliente } from '@/services/clientes.service';

const ID_FORMULARIO = 'formulario-cliente';

const TIPOS_CLIENTE: readonly { valor: TipoClienteApi; etiqueta: string }[] = [
  { valor: 'PERSONA', etiqueta: 'Persona' },
  { valor: 'GRUPO', etiqueta: 'Grupo' },
  { valor: 'EMPRESA', etiqueta: 'Empresa' },
];

const TIPOS_DOCUMENTO: readonly { valor: TipoDocumentoClienteApi; etiqueta: string }[] = [
  { valor: 'CI', etiqueta: 'CI' },
  { valor: 'NIT', etiqueta: 'NIT' },
  { valor: 'PASAPORTE', etiqueta: 'Pasaporte' },
  { valor: 'CEX', etiqueta: 'CEX' },
  { valor: 'OTRO', etiqueta: 'Otro' },
];

type Props = {
  cliente: ClienteDetalle | null;
  onCerrar: () => void;
  onGuardado: (guardado: ClienteDetalle) => void;
};

export function DialogoCliente({ cliente, onCerrar, onGuardado }: Props) {
  const invalidar = useInvalidarClientesYReservas();
  const idTipoDoc = useId();

  const [tipo, setTipo] = useState<TipoClienteApi>(cliente?.tipo ?? 'PERSONA');
  const [nombre, setNombre] = useState(cliente?.nombre ?? '');
  const [telefono, setTelefono] = useState(cliente?.telefono ?? '');
  const [correo, setCorreo] = useState(cliente?.correo ?? '');
  const [tipoDocumento, setTipoDocumento] = useState<TipoDocumentoClienteApi | ''>(
    cliente?.tipoDocumento ?? '',
  );
  const [numeroDocumento, setNumeroDocumento] = useState(cliente?.numeroDocumento ?? '');
  const [complemento, setComplemento] = useState(cliente?.complemento ?? '');
  const [razonSocial, setRazonSocial] = useState(cliente?.razonSocial ?? '');
  const [limiteCredito, setLimiteCredito] = useState<number | null>(cliente ? cliente.limiteCredito : 0);
  const [notas, setNotas] = useState(cliente?.notas ?? '');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  const enCurso = useRef(false);

  const esEdicion = cliente !== null;

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (enCurso.current) return;

    const carga = {
      tipo,
      nombre,
      telefono: telefono.trim() || null,
      correo: correo.trim() || null,
      tipoDocumento: numeroDocumento.trim() ? (tipoDocumento || null) : null,
      numeroDocumento: numeroDocumento.trim() || null,
      complemento: numeroDocumento.trim() ? (complemento.trim() || null) : null,
      razonSocial: razonSocial.trim() || null,
      limiteCredito: limiteCredito ?? 0,
      notas: notas.trim() || null,
    };

    const validacion = crearClienteSchema.safeParse(carga);
    if (!validacion.success) {
      const nuevos: Record<string, string> = {};
      for (const issue of validacion.error.issues) {
        const campo = String(issue.path[0] ?? 'general');
        if (!nuevos[campo]) nuevos[campo] = issue.message;
      }
      setErrores(nuevos);
      return;
    }

    setErrores({});
    enCurso.current = true;
    setEnviando(true);
    try {
      const guardado = esEdicion
        ? await actualizarCliente(cliente.id, validacion.data)
        : await crearCliente(validacion.data);
      invalidar();
      onGuardado(guardado);
    } catch (err) {
      await avisar({
        titulo: esEdicion ? 'No se guardaron los cambios' : 'No se creó el cliente',
        mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
      });
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  };

  return (
    <Dialogo
      abierto
      amplio
      titulo={esEdicion ? `Editar a ${cliente.nombre}` : 'Nuevo cliente'}
      mensaje={
        esEdicion
          ? 'Actualiza los datos de contacto, documento o límite de crédito.'
          : 'Registra los datos del cliente para reservas, comprobantes o crédito.'
      }
      onCerrar={() => {
        if (!enCurso.current) onCerrar();
      }}
      acciones={
        <>
          <Boton variante="fantasma" onClick={onCerrar} disabled={enviando}>
            Cancelar
          </Boton>
          <Boton type="submit" form={ID_FORMULARIO} variante="primario" disabled={enviando} aria-busy={enviando}>
            {enviando ? 'Guardando…' : esEdicion ? 'Guardar cambios' : 'Crear cliente'}
          </Boton>
        </>
      }
    >
      <form id={ID_FORMULARIO} noValidate onSubmit={(e) => void enviar(e)} className="flex flex-col gap-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="flex flex-col gap-1.5 sm:col-span-5">
            <span className="etiqueta texto-secundario">Tipo</span>
            <div className="grid grid-cols-3 border border-[var(--linf)] bg-[var(--bg)]" role="group" aria-label="Tipo de cliente">
              {TIPOS_CLIENTE.map((opcion) => {
                const activo = tipo === opcion.valor;
                return (
                  <button
                    key={opcion.valor}
                    type="button"
                    aria-pressed={activo}
                    disabled={enviando}
                    onClick={() => setTipo(opcion.valor)}
                    className={[
                      'min-h-[44px] border-l border-[var(--linf)] px-1.5 text-xs font-semibold first:border-l-0',
                      activo ? 'bg-[var(--txt)] text-[var(--bg)]' : 'text-[var(--txt)]',
                    ].join(' ')}
                  >
                    {opcion.etiqueta}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sm:col-span-7">
            <CampoTexto
              etiqueta="Nombre o grupo"
              valor={nombre}
              onCambio={setNombre}
              mensajeError={errores.nombre}
              disabled={enviando}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="sm:col-span-4">
            <CampoTelefono
              etiqueta="Teléfono"
              valor={telefono}
              onCambio={setTelefono}
              mensajeError={errores.telefono}
              disabled={enviando}
            />
          </div>
          <div className="sm:col-span-8">
            <CampoCorreo
              etiqueta="Correo (opcional)"
              valor={correo}
              onCambio={setCorreo}
              mensajeError={errores.correo}
              disabled={enviando}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="flex flex-col gap-1.5 sm:col-span-4">
            <label htmlFor={idTipoDoc} className="etiqueta texto-secundario">
              Tipo doc.
            </label>
            <select
              id={idTipoDoc}
              value={tipoDocumento}
              disabled={enviando}
              onChange={(e) => setTipoDocumento(e.target.value as TipoDocumentoClienteApi | '')}
              aria-invalid={Boolean(errores.tipoDocumento)}
              className={[
                'min-h-[44px] w-full border bg-[var(--bg)] px-2.5 text-sm text-[var(--txt)]',
                errores.tipoDocumento ? 'border-[var(--ocupada)]' : 'border-[var(--linf)]',
              ].join(' ')}
            >
              <option value="">Sin documento</option>
              {TIPOS_DOCUMENTO.map((t) => (
                <option key={t.valor} value={t.valor}>
                  {t.etiqueta}
                </option>
              ))}
            </select>
            {errores.tipoDocumento ? (
              <p className="text-sm text-[var(--ocupada)]" role="alert">
                {errores.tipoDocumento}
              </p>
            ) : null}
          </div>

          <div className="sm:col-span-8">
            <CampoDocumento
              etiqueta="Número de documento"
              documento={numeroDocumento}
              alfanumerico={tipoDocumento === 'PASAPORTE' || tipoDocumento === 'CEX' || tipoDocumento === 'OTRO'}
              onCambioDocumento={(v) => {
                setNumeroDocumento(v);
                if (v && !tipoDocumento) setTipoDocumento('CI');
              }}
              complemento={complemento}
              onCambioComplemento={setComplemento}
              mensajeErrorDocumento={errores.numeroDocumento}
              mensajeErrorComplemento={errores.complemento}
              disabled={enviando}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="sm:col-span-7">
            <CampoTexto
              etiqueta="Razón social (opcional)"
              variante="textoLibre"
              valor={razonSocial}
              onCambio={setRazonSocial}
              mensajeError={errores.razonSocial}
              disabled={enviando}
            />
          </div>
          <div className="sm:col-span-5">
            <CampoMonto
              etiqueta="Límite crédito (Bs)"
              valor={limiteCredito}
              onCambio={setLimiteCredito}
              mensajeError={errores.limiteCredito}
              disabled={enviando}
            />
          </div>
        </div>

        <CampoTexto
          etiqueta="Notas (opcional)"
          variante="textoLibre"
          valor={notas}
          onCambio={setNotas}
          mensajeError={errores.notas}
          disabled={enviando}
        />
      </form>
    </Dialogo>
  );
}
