'use client';

import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  actualizarReservaSchema,
  crearReservaSchema,
  type MesaAgendaReserva,
  type MetodoPagoDisponible,
  type ReservaDetalle,
} from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { CampoEntero, CampoMonto, CampoTelefono, CampoTexto } from '@/components/ui/campos';
import { Dialogo, avisar } from '@/components/ui/dialogo';
import { useClientes, useInvalidarClientesYReservas } from '@/hooks/use-clientes';
import { useMetodosPago } from '@/hooks/use-cuenta';
import { actualizarReserva, crearReserva } from '@/services/reservas.service';
import {
  desplazarFechaIso,
  fechaYHoraLocales,
  isoLocalBolivia,
} from '@/utils/fecha';
import { formatoBs } from '@/utils/formato';

const ID_FORMULARIO = 'formulario-reserva';

type Props = {
  reserva: ReservaDetalle | null;
  fechaPorDefecto: string;
  mesaPorDefectoId?: string | null;
  mesas: MesaAgendaReserva[];
  puedeVerClientes: boolean;
  onCerrar: () => void;
  onGuardada: () => void;
};

export function DialogoReserva({
  reserva,
  fechaPorDefecto,
  mesaPorDefectoId = null,
  mesas,
  puedeVerClientes,
  onCerrar,
  onGuardada,
}: Props) {
  const invalidar = useInvalidarClientesYReservas();
  const mesasActivas = useMemo(() => mesas.filter((m) => m.estadoFisico === 'ACTIVA'), [mesas]);
  const consultaClientes = useClientes('', puedeVerClientes);
  const consultaMetodos = useMetodosPago();

  const metodosDisponibles = useMemo(
    () => (consultaMetodos.data ?? []).filter((m) => m.disponibleAlCobrar),
    [consultaMetodos.data],
  );

  const inicioInicial = reserva ? fechaYHoraLocales(reserva.iniciaEn) : { fecha: fechaPorDefecto, hora: '19:00' };
  const finInicial = reserva ? fechaYHoraLocales(reserva.terminaEn) : { fecha: fechaPorDefecto, hora: '21:00' };

  const idMesa = useId();
  const idCliente = useId();
  const idFecha = useId();
  const idHoraInicio = useId();
  const idHoraFin = useId();
  const idMetodoSena = useId();

  const [mesaId, setMesaId] = useState(
    reserva?.mesa.id ?? mesaPorDefectoId ?? mesasActivas[0]?.id ?? '',
  );
  const [clienteId, setClienteId] = useState(reserva?.cliente?.id ?? '');
  const [nombreContacto, setNombreContacto] = useState(reserva?.nombreContacto ?? '');
  const [telefonoContacto, setTelefonoContacto] = useState(reserva?.telefonoContacto ?? '');
  const [fecha, setFecha] = useState(inicioInicial.fecha);
  const [horaInicio, setHoraInicio] = useState(inicioInicial.hora);
  const [horaFin, setHoraFin] = useState(finInicial.hora);
  const [personas, setPersonas] = useState(reserva?.personas ? String(reserva.personas) : '4');
  const [estado, setEstado] = useState<'PENDIENTE' | 'CONFIRMADA'>(
    reserva?.estado === 'CONFIRMADA' ? 'CONFIRMADA' : 'PENDIENTE',
  );
  const [notas, setNotas] = useState(reserva?.notas ?? '');

  // Seña opcional al crear la reserva
  const [conSena, setConSena] = useState(false);
  const [montoSena, setMontoSena] = useState<number | null>(null);
  const [metodoSenaId, setMetodoSenaId] = useState('');
  const [recibidoSena, setRecibidoSena] = useState<number | null>(null);
  const [referenciaSena, setReferenciaSena] = useState('');

  const [errores, setErrores] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  const enCurso = useRef(false);

  const esEdicion = reserva !== null;
  const cruzaMedianoche = Boolean(horaInicio && horaFin && horaFin <= horaInicio);
  const metodoSenaActivo: MetodoPagoDisponible | null =
    metodosDisponibles.find((m) => m.id === metodoSenaId) ?? metodosDisponibles[0] ?? null;
  const senaEnEfectivo = metodoSenaActivo?.afectaEfectivo ?? true;

  const cambioSena =
    conSena && senaEnEfectivo && montoSena !== null && recibidoSena !== null && recibidoSena >= montoSena
      ? Number((recibidoSena - montoSena).toFixed(2))
      : 0;

  const alElegirCliente = (nuevoId: string) => {
    setClienteId(nuevoId);
    const encontrado = (consultaClientes.data ?? []).find((c) => c.id === nuevoId);
    if (encontrado) {
      if (!nombreContacto.trim() || nombreContacto === reserva?.nombreContacto) {
        setNombreContacto(encontrado.nombre);
      }
      if (!telefonoContacto.trim() && encontrado.telefono) {
        setTelefonoContacto(encontrado.telefono);
      }
    }
  };

  const enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (enCurso.current) return;

    const nuevos: Record<string, string> = {};
    if (!mesaId) nuevos.mesaId = 'Elige una mesa.';
    if (!fecha) nuevos.fecha = 'Indica la fecha.';
    if (!horaInicio) nuevos.horaInicio = 'Indica la hora de inicio.';
    if (!horaFin) nuevos.horaFin = 'Indica la hora de fin.';
    if (conSena && !esEdicion) {
      if (montoSena === null || montoSena <= 0) nuevos.montoSena = 'Indica el monto de la seña.';
      if (!metodoSenaActivo) nuevos.metodoSena = 'Elige un método de pago.';
      if (senaEnEfectivo && montoSena !== null && recibidoSena !== null && recibidoSena < montoSena) {
        nuevos.recibidoSena = 'El efectivo recibido no cubre la seña.';
      }
      if (metodoSenaActivo?.requiereReferencia && !referenciaSena.trim()) {
        nuevos.referenciaSena = `Escribe la referencia de ${metodoSenaActivo.nombre}.`;
      }
    }

    if (Object.keys(nuevos).length > 0) {
      setErrores(nuevos);
      return;
    }

    const fechaFin = cruzaMedianoche ? desplazarFechaIso(fecha, 1) : fecha;
    const iniciaEn = isoLocalBolivia(fecha, horaInicio);
    const terminaEn = isoLocalBolivia(fechaFin, horaFin);
    const nPersonas = personas.trim() ? Number(personas) : null;

    if (esEdicion) {
      const validacion = actualizarReservaSchema.safeParse({
        mesaId,
        clienteId: clienteId || null,
        nombreContacto,
        telefonoContacto: telefonoContacto.trim() || null,
        iniciaEn,
        terminaEn,
        personas: nPersonas,
        estado,
        notas: notas.trim() || null,
      });
      if (!validacion.success) {
        setErrores(mapearErrores(validacion.error.issues));
        return;
      }

      setErrores({});
      enCurso.current = true;
      setEnviando(true);
      try {
        await actualizarReserva(reserva.id, validacion.data);
        invalidar();
        onGuardada();
      } catch (err) {
        await avisar({
          titulo: 'No se actualizó la reserva',
          mensaje: err instanceof Error ? err.message : 'Intenta de nuevo.',
        });
      } finally {
        enCurso.current = false;
        setEnviando(false);
      }
      return;
    }

    const validacion = crearReservaSchema.safeParse({
      mesaId,
      clienteId: clienteId || null,
      nombreContacto,
      telefonoContacto: telefonoContacto.trim() || null,
      iniciaEn,
      terminaEn,
      personas: nPersonas,
      estado,
      notas: notas.trim() || null,
      ...(conSena && montoSena && metodoSenaActivo
        ? {
            sena: {
              monto: montoSena,
              metodoPagoId: metodoSenaActivo.id,
              ...(senaEnEfectivo && recibidoSena !== null ? { montoRecibido: recibidoSena } : {}),
              ...(referenciaSena.trim() ? { referencia: referenciaSena.trim() } : {}),
            },
          }
        : {}),
    });

    if (!validacion.success) {
      setErrores(mapearErrores(validacion.error.issues));
      return;
    }

    setErrores({});
    enCurso.current = true;
    setEnviando(true);
    try {
      await crearReserva(validacion.data);
      invalidar();
      onGuardada();
    } catch (err) {
      await avisar({
        titulo: 'No se pudo reservar',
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
      titulo={esEdicion ? `Editar reserva · ${reserva.mesa.nombre}` : 'Nueva reserva'}
      mensaje={
        esEdicion
          ? 'Modifica la mesa, el horario o los datos de contacto.'
          : 'Agenda una mesa por fecha y horario. Si cobras seña, entra al turno actual de caja.'
      }
      onCerrar={() => {
        if (!enCurso.current) onCerrar();
      }}
      acciones={
        <>
          <Boton variante="fantasma" onClick={onCerrar} disabled={enviando}>
            Cancelar
          </Boton>
          <Boton
            type="submit"
            form={ID_FORMULARIO}
            variante="primario"
            disabled={enviando || mesasActivas.length === 0}
            aria-busy={enviando}
          >
            {enviando ? 'Guardando…' : esEdicion ? 'Guardar cambios' : 'Crear reserva'}
          </Boton>
        </>
      }
    >
      <form id={ID_FORMULARIO} noValidate onSubmit={(e) => void enviar(e)} className="flex flex-col gap-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className={`flex flex-col gap-1.5 ${puedeVerClientes ? 'sm:col-span-5' : 'sm:col-span-12'}`}>
            <label htmlFor={idMesa} className="etiqueta texto-secundario">
              Mesa
            </label>
            <select
              id={idMesa}
              value={mesaId}
              disabled={enviando}
              onChange={(e) => setMesaId(e.target.value)}
              aria-invalid={Boolean(errores.mesaId)}
              className={[
                'min-h-[44px] w-full border bg-[var(--bg)] px-2.5 text-sm text-[var(--txt)]',
                errores.mesaId ? 'border-[var(--ocupada)]' : 'border-[var(--linf)]',
              ].join(' ')}
            >
              {mesasActivas.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre} {m.zona ? `(${m.zona})` : ''}
                </option>
              ))}
            </select>
            {errores.mesaId ? (
              <p className="text-sm text-[var(--ocupada)]" role="alert">
                {errores.mesaId}
              </p>
            ) : null}
          </div>

          {puedeVerClientes ? (
            <div className="flex flex-col gap-1.5 sm:col-span-7">
              <label htmlFor={idCliente} className="etiqueta texto-secundario">
                Cliente registrado (opcional)
              </label>
              <select
                id={idCliente}
                value={clienteId}
                disabled={enviando || consultaClientes.isPending}
                onChange={(e) => alElegirCliente(e.target.value)}
                className="min-h-[44px] w-full border border-[var(--linf)] bg-[var(--bg)] px-2.5 text-sm text-[var(--txt)]"
              >
                <option value="">Sin enlazar a ficha</option>
                {(consultaClientes.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                    {c.telefono ? ` · ${c.telefono}` : ''}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="sm:col-span-7">
            <CampoTexto
              etiqueta="Nombre de contacto"
              valor={nombreContacto}
              onCambio={setNombreContacto}
              mensajeError={errores.nombreContacto}
              disabled={enviando}
            />
          </div>
          <div className="sm:col-span-5">
            <CampoTelefono
              etiqueta="Teléfono"
              valor={telefonoContacto}
              onCambio={setTelefonoContacto}
              mensajeError={errores.telefonoContacto}
              disabled={enviando}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1.35fr_1fr_1fr]">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={idFecha} className="etiqueta texto-secundario">
              Fecha
            </label>
            <input
              id={idFecha}
              type="date"
              value={fecha}
              disabled={enviando}
              onChange={(e) => setFecha(e.target.value)}
              aria-invalid={Boolean(errores.fecha)}
              className={[
                'min-h-[44px] w-full border bg-[var(--bg)] px-2.5 text-sm text-[var(--txt)]',
                errores.fecha ? 'border-[var(--ocupada)]' : 'border-[var(--linf)]',
              ].join(' ')}
            />
            {errores.fecha ? (
              <p className="text-sm text-[var(--ocupada)]" role="alert">
                {errores.fecha}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={idHoraInicio} className="etiqueta texto-secundario">
              Inicio
            </label>
            <input
              id={idHoraInicio}
              type="time"
              value={horaInicio}
              disabled={enviando}
              onChange={(e) => setHoraInicio(e.target.value)}
              aria-invalid={Boolean(errores.horaInicio || errores.iniciaEn)}
              className={[
                'min-h-[44px] w-full border bg-[var(--bg)] px-2.5 text-sm text-[var(--txt)]',
                errores.horaInicio || errores.iniciaEn ? 'border-[var(--ocupada)]' : 'border-[var(--linf)]',
              ].join(' ')}
            />
            {errores.horaInicio || errores.iniciaEn ? (
              <p className="text-sm text-[var(--ocupada)]" role="alert">
                {errores.horaInicio ?? errores.iniciaEn}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={idHoraFin} className="etiqueta texto-secundario">
              Fin
            </label>
            <input
              id={idHoraFin}
              type="time"
              value={horaFin}
              disabled={enviando}
              onChange={(e) => setHoraFin(e.target.value)}
              aria-invalid={Boolean(errores.horaFin || errores.terminaEn)}
              className={[
                'min-h-[44px] w-full border bg-[var(--bg)] px-2.5 text-sm text-[var(--txt)]',
                errores.horaFin || errores.terminaEn ? 'border-[var(--ocupada)]' : 'border-[var(--linf)]',
              ].join(' ')}
            />
            {errores.horaFin || errores.terminaEn ? (
              <p className="text-sm text-[var(--ocupada)]" role="alert">
                {errores.horaFin ?? errores.terminaEn}
              </p>
            ) : null}
          </div>
        </div>

        {cruzaMedianoche ? (
          <p className="text-xs text-[var(--sec)]">
            La hora de fin cruza la medianoche: terminará el {desplazarFechaIso(fecha, 1)} a las {horaFin}.
          </p>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="sm:col-span-3">
            <CampoEntero
              etiqueta="Personas"
              valor={personas}
              onCambio={setPersonas}
              mensajeError={errores.personas}
              disabled={enviando}
            />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-5">
            <span className="etiqueta texto-secundario">Estado inicial</span>
            <div className="grid grid-cols-2 border border-[var(--linf)] bg-[var(--bg)]" role="group" aria-label="Estado de reserva">
              {(
                [
                  ['PENDIENTE', 'Pendiente'],
                  ['CONFIRMADA', 'Confirmada'],
                ] as const
              ).map(([valor, texto]) => {
                const activo = estado === valor;
                return (
                  <button
                    key={valor}
                    type="button"
                    aria-pressed={activo}
                    disabled={enviando}
                    onClick={() => setEstado(valor)}
                    className={[
                      'min-h-[44px] border-l border-[var(--linf)] px-2 text-xs font-semibold first:border-l-0',
                      activo ? 'bg-[var(--txt)] text-[var(--bg)]' : 'text-[var(--txt)]',
                    ].join(' ')}
                  >
                    {texto}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="sm:col-span-4">
            <CampoTexto
              etiqueta="Notas (opcional)"
              variante="textoLibre"
              valor={notas}
              onCambio={setNotas}
              mensajeError={errores.notas}
              disabled={enviando}
            />
          </div>
        </div>

        {!esEdicion ? (
          <div className="flex flex-col gap-2.5 border border-[var(--lin)] bg-[var(--ele)] px-3 py-2.5">
            <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm font-semibold">
              <input
                type="checkbox"
                checked={conSena}
                disabled={enviando}
                onChange={(e) => setConSena(e.target.checked)}
                className="h-5 w-5 accent-[var(--neon)]"
              />
              Registrar seña ahora (entra a la caja abierta)
            </label>

            {conSena ? (
              <div className="flex flex-col gap-2.5">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <CampoMonto
                    etiqueta="Seña (Bs)"
                    valor={montoSena}
                    onCambio={(v) => {
                      setMontoSena(v);
                      if (senaEnEfectivo) setRecibidoSena(v);
                    }}
                    mensajeError={errores.montoSena}
                    disabled={enviando}
                  />
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor={idMetodoSena} className="etiqueta texto-secundario">
                      Método
                    </label>
                    <select
                      id={idMetodoSena}
                      value={metodoSenaActivo?.id ?? ''}
                      disabled={enviando || consultaMetodos.isPending}
                      onChange={(e) => setMetodoSenaId(e.target.value)}
                      className="min-h-[44px] w-full border border-[var(--linf)] bg-[var(--bg)] px-2.5 text-sm text-[var(--txt)]"
                    >
                      {metodosDisponibles.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                  {senaEnEfectivo ? (
                    <CampoMonto
                      etiqueta="Recibido (Bs)"
                      valor={recibidoSena}
                      onCambio={setRecibidoSena}
                      mensajeError={errores.recibidoSena}
                      disabled={enviando}
                    />
                  ) : metodoSenaActivo?.requiereReferencia ? (
                    <CampoTexto
                      etiqueta="Referencia"
                      variante="textoLibre"
                      valor={referenciaSena}
                      onCambio={setReferenciaSena}
                      mensajeError={errores.referenciaSena}
                      disabled={enviando}
                    />
                  ) : null}
                </div>

                {senaEnEfectivo && cambioSena > 0 ? (
                  <p className="text-xs text-[var(--sec)]" aria-live="polite">
                    Cambio a devolver: <strong className="cifras-sm text-[var(--libre)]">{formatoBs(cambioSena)}</strong>
                  </p>
                ) : null}

                {senaEnEfectivo && metodoSenaActivo?.requiereReferencia ? (
                  <CampoTexto
                    etiqueta={`Referencia (${metodoSenaActivo.nombre})`}
                    variante="textoLibre"
                    valor={referenciaSena}
                    onCambio={setReferenciaSena}
                    mensajeError={errores.referenciaSena}
                    disabled={enviando}
                  />
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </form>
    </Dialogo>
  );
}

function mapearErrores(issues: readonly { path: PropertyKey[]; message: string }[]): Record<string, string> {
  const mapa: Record<string, string> = {};
  for (const issue of issues) {
    const campo = String(issue.path[0] ?? 'general');
    if (!mapa[campo]) mapa[campo] = issue.message;
  }
  return mapa;
}
