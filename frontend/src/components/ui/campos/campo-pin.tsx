'use client';

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { CAMPOS, filtrarCampo } from '@taco/shared';
import { Icono } from '@/components/ui/icono';

const MAX_PIN = CAMPOS.pin.max;

type PropsCampoPin = {
  etiqueta?: string;
  valor: string;
  onCambio: (v: string) => void;
  /** Enviar el PIN: tecla Enter o botón OK */
  onConfirmar?: () => void;
  longitudObjetivo?: number;
  mensajeError?: string;
  deshabilitado?: boolean;
  mostrarTeclado?: boolean;
};

export function CampoPin({
  etiqueta = 'PIN',
  valor,
  onCambio,
  onConfirmar,
  longitudObjetivo = 4,
  mensajeError,
  deshabilitado,
  mostrarTeclado = true,
}: PropsCampoPin) {
  const [indiceActivo, setIndiceActivo] = useState(0);
  const inputOcultoRef = useRef<HTMLInputElement>(null);
  /** Verdadero si el foco actual se movió con Tab (y no con el ratón o el dedo) */
  const navegaConTab = useRef(false);
  const idCampo = useId();
  const idError = `${idCampo}-error`;

  const aplicarPin = useCallback(
    (siguiente: string) => {
      const filtrado = filtrarCampo('pin', siguiente);
      onCambio(filtrado);
      setIndiceActivo(Math.min(filtrado.length, longitudObjetivo - 1));
    },
    [onCambio, longitudObjetivo],
  );

  const agregarDigito = useCallback(
    (d: string) => {
      if (valor.length >= MAX_PIN) return;
      aplicarPin(valor + d);
    },
    [aplicarPin, valor],
  );

  const borrar = useCallback(() => {
    aplicarPin(valor.slice(0, -1));
  }, [aplicarPin, valor]);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Tab') navegaConTab.current = true;
      if (deshabilitado || e.ctrlKey || e.metaKey || e.altKey) return;
      // Con un diálogo abierto o escribiendo en otro campo, las teclas no son del PIN.
      // El campo oculto propio queda fuera: tiene su propio manejador.
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      const destino = e.target instanceof HTMLElement ? e.target : null;
      if (destino?.closest('input, textarea, select, [contenteditable="true"]')) return;

      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        agregarDigito(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        borrar();
      } else if (e.key === 'Enter' && onConfirmar && !e.repeat && valor.length > 0) {
        // Quien llegó con Tab a un botón o enlace espera que Enter lo active. Si el foco quedó ahí
        // por un clic (una tecla del teclado en pantalla, el usuario elegido), Enter envía el PIN.
        if (navegaConTab.current && destino?.closest('button, a[href]')) return;
        e.preventDefault();
        onConfirmar();
      }
    };
    const onPuntero = () => {
      navegaConTab.current = false;
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPuntero);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPuntero);
    };
  }, [agregarDigito, borrar, deshabilitado, onConfirmar, valor]);

  const manejarTecladoOculto = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      borrar();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat) onConfirmar?.();
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <span id={`${idCampo}-etiqueta`} className="etiqueta texto-secundario">
        {etiqueta}
      </span>
      <input
        ref={inputOcultoRef}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        className="sr-only focus:not-sr-only focus:absolute focus:left-0 focus:top-0 focus:z-10 focus:h-11 focus:w-full focus:max-w-xs focus:border-2 focus:border-[var(--pano)] focus:bg-[var(--bg)] focus:px-3 focus:text-[var(--txt)]"
        value={valor}
        maxLength={MAX_PIN}
        disabled={deshabilitado}
        aria-invalid={Boolean(mensajeError)}
        aria-describedby={mensajeError ? idError : undefined}
        aria-labelledby={`${idCampo}-etiqueta`}
        onChange={(e) => aplicarPin(e.target.value)}
        onPaste={(e) => {
          e.preventDefault();
          aplicarPin(valor + e.clipboardData.getData('text'));
        }}
        onKeyDown={manejarTecladoOculto}
      />
      <div
        className="flex gap-2.5"
        role="group"
        aria-label="Dígitos del PIN"
        aria-describedby={mensajeError ? idError : undefined}
      >
        {Array.from({ length: longitudObjetivo }, (_, i) => {
          const lleno = valor.length > i;
          const cursor = i === indiceActivo && valor.length < longitudObjetivo;
          return (
            <button
              key={i}
              type="button"
              tabIndex={-1}
              className={[
                'flex h-16 w-14 items-center justify-center rounded-sm border bg-[var(--bg)]',
                cursor ? 'border-2 border-[var(--pano)]' : 'border border-[var(--linf)]',
              ].join(' ')}
              disabled={deshabilitado}
              onClick={() => {
                setIndiceActivo(i);
                inputOcultoRef.current?.focus();
              }}
              aria-label={`Dígito ${i + 1}${lleno ? ', ingresado' : ''}`}
            >
              {lleno ? (
                <b className="h-3.5 w-3.5 rounded-full bg-[var(--txt)]" aria-hidden />
              ) : cursor ? (
                <u className="h-7 w-0.5 bg-[var(--pano)] not-italic" aria-hidden />
              ) : null}
            </button>
          );
        })}
      </div>
      {mensajeError ? (
        <p id={idError} className="text-sm text-[var(--ocupada)]" role="alert">
          {mensajeError}
        </p>
      ) : null}
      {mostrarTeclado ? (
        <div
          className="grid max-w-xs grid-cols-3 gap-2"
          style={{ gridTemplateColumns: 'repeat(3, minmax(72px, 1fr))' }}
          role="group"
          aria-label="Teclado numérico"
        >
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <Tecla key={d} deshabilitado={deshabilitado} onClick={() => agregarDigito(d)}>
              {d}
            </Tecla>
          ))}
          <Tecla deshabilitado={deshabilitado} onClick={borrar} aria-label="Borrar">
            <Icono nombre="borrar-pin" tamano={24} className="text-[var(--sec)]" />
          </Tecla>
          <Tecla deshabilitado={deshabilitado} onClick={() => agregarDigito('0')}>
            0
          </Tecla>
          <Tecla
            deshabilitado={deshabilitado}
            onClick={() => onConfirmar?.()}
            className="bg-[var(--txt)] font-bold text-[var(--bg)]"
          >
            OK
          </Tecla>
        </div>
      ) : null}
    </div>
  );
}

function Tecla({
  children,
  onClick,
  className = '',
  deshabilitado,
  'aria-label': ariaLabel,
}: {
  children: ReactNode;
  onClick: () => void;
  className?: string;
  deshabilitado?: boolean;
  'aria-label'?: string;
}) {
  return (
    <button
      type="button"
      disabled={deshabilitado}
      className={[
        'flex min-h-[54px] items-center justify-center rounded-sm border border-[var(--lin)] bg-[var(--ele)]',
        'cifras-lg font-medium disabled:cursor-not-allowed disabled:opacity-50',
        className,
      ].join(' ')}
      onClick={onClick}
      aria-label={ariaLabel}
    >
      {children}
    </button>
  );
}