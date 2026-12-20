'use client';

const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const ETIQUETAS_HORA = [0, 3, 6, 9, 12, 15, 18, 21];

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

  const ancho = 24 * ANCHO_CELDA + 38;
  const alto = 7 * ALTO_CELDA + 24;

  const horasPico = heatmap
    .flatMap((fila, dia) =>
      fila.map((minutos, hora) => ({ dia, hora, minutos })),
    )
    .filter((c) => c.minutos > 0)
    .sort((a, b) => b.minutos - a.minutos)
    .slice(0, 5);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--sec)]" aria-hidden="true">
        <span>0 min</span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-xs opacity-25" style={{ background: 'var(--neon)' }} />
          <span className="inline-block size-2.5 rounded-xs opacity-60" style={{ background: 'var(--neon)' }} />
          <span className="inline-block size-2.5 rounded-xs" style={{ background: 'var(--neon)' }} />
          Intensidad
        </span>
        <span>{Math.round(max)} min</span>
      </div>
      <svg
        viewBox={`0 0 ${ancho} ${alto}`}
        className="h-auto w-full max-w-[36rem]"
        aria-hidden="true"
      >
        {ETIQUETAS_HORA.map((hora) => (
          <text
            key={`h-${hora}`}
            x={34 + hora * ANCHO_CELDA + ANCHO_CELDA / 2}
            y={10}
            textAnchor="middle"
            className="fill-[var(--sec)] text-[8px]"
          >
            {String(hora).padStart(2, '0')}
          </text>
        ))}
        {heatmap.map((fila, dia) => (
          <text
            key={`etq-${dia}`}
            x={0}
            y={18 + dia * ALTO_CELDA + ALTO_CELDA * 0.72}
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
                x={34 + hora * ANCHO_CELDA}
                y={16 + dia * ALTO_CELDA}
                width={ANCHO_CELDA - 1}
                height={ALTO_CELDA - 1}
                fill="var(--neon)"
                fillOpacity={Number(opacidad.toFixed(2))}
              />
            );
          }),
        )}
      </svg>
      <p className="sr-only">
        Mapa de ocupación por hora y día. Máximo {Math.round(max)} minutos en una celda.
        {horasPico.length > 0
          ? ` Horas con más uso: ${horasPico.map((c) => `${DIAS[c.dia]} ${String(c.hora).padStart(2, '0')}:00 (${Math.round(c.minutos)} min)`).join(', ')}.`
          : ''}
      </p>
    </div>
  );
}