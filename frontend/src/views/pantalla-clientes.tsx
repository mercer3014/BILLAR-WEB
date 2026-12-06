'use client';

import { useId, useState } from 'react';
import { useFlechasPestanas } from '@/hooks/use-pestanas-teclado';
import {
  EVENTOS_CLIENTES,
  EVENTOS_RESERVAS,
  EVENTOS_SALON,
  tienePermiso,
  type CodigoPermiso,
} from '@taco/shared';
import { BotonExportarExcel } from '@/components/productos/boton-exportar-excel';
import { PanelClientes } from '@/components/clientes/panel-clientes';
import { descargarClientesExcel } from '@/services/exportar.service';
import { PanelReservas } from '@/components/clientes/panel-reservas';
import { useSesion } from '@/components/providers/contexto-sesion';
import { FilaDesplazable } from '@/components/ui/fila-desplazable';
import { useInvalidarClientesYReservas } from '@/hooks/use-clientes';
import { useTiempoReal } from '@/hooks/use-tiempo-real';

type Pestana = 'clientes' | 'reservas';

const EVENTOS = [
  EVENTOS_CLIENTES.cambio,
  EVENTOS_RESERVAS.cambio,
  EVENTOS_SALON.cambioMesa,
  EVENTOS_SALON.cambioGeneral,
];

export function PantallaClientes() {
  const { usuario } = useSesion();
  const puede = (codigo: CodigoPermiso) =>
    usuario.usuario.esPropietario || tienePermiso(usuario.permisos, codigo);

  const puedeVerClientes = puede('cuentas.fiar');
  const puedeEditarClientes = puede('clientes.editar');
  const puedeCobrarFiado = puede('cuentas.cobrar');
  const puedeGestionarReservas = puede('reservas.gestionar');

  const invalidar = useInvalidarClientesYReservas();
  const sinConexion = useTiempoReal(EVENTOS, invalidar, usuario.sucursal?.id);

  const pestanaInicial: Pestana = puedeVerClientes ? 'clientes' : 'reservas';
  const [pestanaElegida, setPestanaElegida] = useState<Pestana>(pestanaInicial);
  const [buscarClientes, setBuscarClientes] = useState('');

  const pestanaActiva: Pestana =
    pestanaElegida === 'clientes' && !puedeVerClientes
      ? 'reservas'
      : pestanaElegida === 'reservas' && !puedeGestionarReservas
        ? 'clientes'
        : pestanaElegida;

  const idBase = useId();
  const pestañasVisibles = [
    ...(puedeVerClientes ? (['clientes'] as const) : []),
    ...(puedeGestionarReservas ? (['reservas'] as const) : []),
  ];
  const onFlechas = useFlechasPestanas(pestañasVisibles, pestanaActiva, setPestanaElegida);

  if (!puedeVerClientes && !puedeGestionarReservas) {
    return (
      <div className="flex min-w-0 flex-1 flex-col px-3 py-12 text-center sm:px-4">
        <p className="text-[var(--sec)]">No tienes permiso para ver clientes ni gestionar reservas en esta sucursal.</p>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3 p-3 sm:p-4">
      {sinConexion ? (
        <p className="text-center text-xs text-[var(--sec)]" role="status">
          Sin conexión en vivo
        </p>
      ) : null}

      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <FilaDesplazable etiqueta="Secciones de clientes y reservas">
          <div
            className="inline-flex flex-nowrap overflow-hidden rounded-sm border border-[var(--linf)] bg-[var(--sup)]"
            role="tablist"
            aria-label="Secciones de clientes y reservas"
          >
            {puedeVerClientes ? (
              <button
                type="button"
                id={`${idBase}-tab-clientes`}
                role="tab"
                aria-selected={pestanaActiva === 'clientes'}
                aria-controls={`${idBase}-panel-clientes`}
                tabIndex={pestanaActiva === 'clientes' ? 0 : -1}
                onClick={() => setPestanaElegida('clientes')}
                onKeyDown={onFlechas}
                className={[
                  'min-h-[var(--control-h)] shrink-0 whitespace-nowrap px-4 text-sm font-semibold',
                  pestanaActiva === 'clientes' ? 'bg-[var(--txt)] text-[var(--bg)]' : 'text-[var(--txt)]',
                ].join(' ')}
              >
                Clientes
              </button>
            ) : null}

            {puedeGestionarReservas ? (
              <button
                type="button"
                id={`${idBase}-tab-reservas`}
                role="tab"
                aria-selected={pestanaActiva === 'reservas'}
                aria-controls={`${idBase}-panel-reservas`}
                tabIndex={pestanaActiva === 'reservas' ? 0 : -1}
                onClick={() => setPestanaElegida('reservas')}
                onKeyDown={onFlechas}
                className={[
                  'min-h-[var(--control-h)] shrink-0 whitespace-nowrap border-l border-[var(--linf)] px-4 text-sm font-semibold first:border-l-0',
                  pestanaActiva === 'reservas' ? 'bg-[var(--txt)] text-[var(--bg)]' : 'text-[var(--txt)]',
                ].join(' ')}
              >
                Reservas
              </button>
            ) : null}
          </div>
        </FilaDesplazable>
        {pestanaActiva === 'clientes' && puedeEditarClientes ? (
          <BotonExportarExcel onExportar={() => descargarClientesExcel({ buscar: buscarClientes.trim() || undefined })} />
        ) : null}
      </div>

      <div
        role="tabpanel"
        id={`${idBase}-panel-${pestanaActiva}`}
        aria-labelledby={`${idBase}-tab-${pestanaActiva}`}
        tabIndex={0}
        className="min-w-0 outline-none"
      >
        {pestanaActiva === 'clientes' && puedeVerClientes ? (
          <PanelClientes
            puedeEditar={puedeEditarClientes}
            puedeCobrar={puedeCobrarFiado}
            buscarSincronizado={buscarClientes}
            onBuscarSincronizado={setBuscarClientes}
          />
        ) : null}

        {pestanaActiva === 'reservas' && puedeGestionarReservas ? (
          <PanelReservas puedeVerClientes={puedeVerClientes} />
        ) : null}
      </div>
    </div>
  );
}
