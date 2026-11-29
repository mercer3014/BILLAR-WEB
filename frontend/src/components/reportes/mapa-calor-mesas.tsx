'use client';

const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

const ANCHO_CELDA = 14;
const ALTO_CELDA = 16;

export function MapaCalorMesas({ heatmap }: { heatmap: number[][] }) {
  const max = heatmap.flat().reduce((m, v) => Math.max(m, v), 0);
  if (max <= 0) {
    return (
      <p className="py-8 text-center text-sm text-[var(--sec)]">
        Sin partidas registradas en este rango para armar el mapa de ocupación.
      </p>
    );
  }

  const ancho = 24 * ANCHO_CELDA + 40;
  const alto = 7 * ALTO_CELDA + 28;

  return (
    <svg viewBox={`0 0 ${ancho} ${alto}`} className="h-auto w-full max-w-full overflow-x-auto" role="img" aria-label="Ocupación por hora y día">
      {heatmap.map((fila, dia) => (
        <text
          key={`etq-${dia}`}
          x={0}
          y={24 + dia * ALTO_CELDA + ALTO_CELDA * 0.75}
          className="fill-[var(--sec)] text-[9px]"
        >
          {DIAS[dia]}
        </text>
      ))}
      {heatmap.map((fila, dia) =>
        fila.map((minutos, hora) => {
          const intensidad = minutos / max;
          const opacidad = 0.08 + intensidad * 0.92;
          return (
            <rect
              key={`${dia}-${hora}`}
              x={36 + hora * ANCHO_CELDA}
              y={16 + dia * ALTO_CELDA}
              width={ANCHO_CELDA - 1}
              height={ALTO_CELDA - 1}
              fill={`color-mix(in srgb, var(--accion) ${Math.round(opacidad * 100)}%, transparent)`}
            >
              <title>{`${DIAS[dia]} ${hora}:00 · ${Math.round(minutos)} min`}</title>
            </rect>
          );
        }),
      )}
    </svg>
  );
}