'use client';

import { Icono } from '@/components/ui/icono';
import Image from 'next/image';
import { useQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import type { UsoArchivo } from '@taco/shared';
import { Boton } from '@/components/ui/boton';
import { galeriaDemo, type OpcionDemo } from '@/components/ui/galeria-demo';
import { listarMisImagenes, subirImagen } from '@/services/archivos.service';
import { avisar } from '@/components/ui/dialogo';

type Props = {
  uso: UsoArchivo;
  imagenId: string | null | undefined;
  vistaPrevia?: string | null;
  onCambio: (imagenId: string | null, vistaPrevia: string | null) => void;
  deshabilitado?: boolean;
  etiqueta?: string;
};

export function SelectorImagen({
  uso,
  imagenId,
  vistaPrevia,
  onCambio,
  deshabilitado,
  etiqueta = 'Imagen',
}: Props) {
  const idEntrada = useId();
  const [arrastrando, setArrastrando] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const [errorSubida, setErrorSubida] = useState<string | null>(null);
  const demo = galeriaDemo(uso);

  const consulta = useQuery({
    queryKey: ['archivos', uso],
    queryFn: () => listarMisImagenes(uso),
  });
  const misImagenes = consulta.data;
  const cargando = subiendo || consulta.isFetching;

  const elegirArchivo = async (archivo: File | undefined) => {
    if (!archivo || deshabilitado || cargando) return;
    setSubiendo(true);
    setErrorSubida(null);
    try {
      const subido = await subirImagen(uso, archivo);
      await consulta.refetch();
      onCambio(subido.id, subido.imagenUrl);
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : 'No se pudo subir.';
      setErrorSubida(mensaje);
      await avisar({ titulo: 'No se subió la imagen', mensaje });
    } finally {
      setSubiendo(false);
    }
  };

  const onArchivoInput = (f: FileList | null) => {
    void elegirArchivo(f?.[0]);
  };

  const elegirDemo = (opcion: OpcionDemo) => {
    const coincidencia = misImagenes?.find((m) => m.ruta === opcion.ruta);
    if (coincidencia) {
      onCambio(coincidencia.id, coincidencia.imagenUrl);
    } else {
      onCambio(null, opcion.ruta);
    }
  };

  const urlActual = vistaPrevia ?? (imagenId ? misImagenes?.find((m) => m.id === imagenId)?.imagenUrl : null);

  return (
    <div className="flex flex-col gap-3">
      <p className="etiqueta texto-secundario">{etiqueta}</p>
      <div className="relative aspect-[4/3] w-full max-w-[220px] overflow-hidden rounded-md border border-[var(--lin)] bg-[var(--ele)]">
        {urlActual && (urlActual.startsWith('/demo/') || urlActual.startsWith('/api/')) ? (
          <Image src={urlActual} alt="" fill sizes="220px" className="object-cover" />
        ) : urlActual ? (
          // eslint-disable-next-line @next/next/no-img-element -- puede ser blob o URL del API
          <img src={urlActual} alt="" className="size-full object-cover" />
        ) : (
          <p className="flex size-full items-center justify-center px-2 text-center text-sm text-[var(--sec)]">Sin imagen</p>
        )}
      </div>

      <label
        className={[
          'flex min-h-[88px] cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed px-3 py-3 text-center',
          arrastrando ? 'border-[var(--neon)] bg-[var(--sup)]' : 'border-[var(--linf)]',
          deshabilitado || cargando ? 'pointer-events-none opacity-60' : '',
        ].join(' ')}
        onDragEnter={(e) => {
          e.preventDefault();
          setArrastrando(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setArrastrando(false);
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          setArrastrando(false);
          void elegirArchivo(e.dataTransfer.files?.[0]);
        }}
      >
        <span className="text-sm font-semibold text-[var(--txt)]">Subir imagen</span>
        <span className="text-sm text-[var(--sec)]">Arrastra aquí o toca para elegir</span>
        <input
          id={idEntrada}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          disabled={deshabilitado || cargando}
          onChange={(e) => onArchivoInput(e.target.files)}
        />
      </label>

      {/* Galerías plegadas: no alargan el formulario hasta que el usuario las abre */}
      <details className="group overflow-hidden rounded-md border border-[var(--lin)]">
        <summary className="flex min-h-[var(--control-h)] cursor-pointer list-none items-center justify-between px-3 text-sm font-semibold">
          Elegir de la galería
          <Icono nombre="chevron-abajo" tamano={16} className="text-[var(--sec)] group-open:rotate-180" />
        </summary>
        <div className="flex max-h-56 flex-col gap-3 overflow-y-auto border-t border-[var(--lin)] p-3">
      <fieldset className="flex flex-col gap-2 border-0 p-0">
          <legend className="etiqueta texto-secundario mb-1">Galería</legend>
          <div className="flex flex-wrap gap-2">
            {demo.map((d) => (
              <button
                key={d.ruta}
                type="button"
                aria-pressed={urlActual === d.ruta}
                disabled={deshabilitado}
                className={[
                  'relative h-14 w-14 overflow-hidden rounded-sm border',
                  urlActual === d.ruta ? 'border-[var(--neon)]' : 'border-[var(--linf)]',
                ].join(' ')}
                onClick={() => elegirDemo(d)}
                title={d.etiqueta}
              >
                <Image src={d.ruta} alt={d.etiqueta} fill sizes="56px" className="object-cover" />
              </button>
            ))}
          </div>
        </fieldset>
  
        {misImagenes && misImagenes.length > 0 ? (
          <fieldset className="flex flex-col gap-2 border-0 p-0">
            <legend className="etiqueta texto-secundario mb-1">Mis imágenes</legend>
            <div className="flex flex-wrap gap-2">
              {misImagenes.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={imagenId === m.id}
                  disabled={deshabilitado}
                  className={[
                    'relative h-14 w-14 overflow-hidden rounded-sm border',
                    imagenId === m.id ? 'border-[var(--neon)]' : 'border-[var(--linf)]',
                  ].join(' ')}
                  onClick={() => onCambio(m.id, m.imagenUrl)}
                  title={m.nombreOriginal ?? 'Subida'}
                >
                  <ImagenArchivo url={m.imagenUrl} alt="" />
                </button>
              ))}
            </div>
          </fieldset>
        ) : null}
        </div>
      </details>

      {urlActual ? (
        <Boton variante="fantasma" disabled={deshabilitado || cargando} onClick={() => onCambio(null, null)}>
          Quitar imagen
        </Boton>
      ) : null}

      {consulta.error || errorSubida ? (
        <p className="text-sm text-[var(--ocupada)]" role="alert">
          {errorSubida ?? (consulta.error instanceof Error ? consulta.error.message : 'Error al cargar imágenes')}
        </p>
      ) : null}
      {cargando ? (
        <p className="text-sm text-[var(--sec)]" aria-live="polite">
          Subiendo…
        </p>
      ) : null}
    </div>
  );
}

function ImagenArchivo({ url, alt }: { url: string; alt: string }) {
  if (url.startsWith('/demo/')) {
    return <Image src={url} alt={alt} fill sizes="56px" className="object-cover" />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={alt} className="size-full object-cover" />
  );
}