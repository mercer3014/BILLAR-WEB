type TamanoInsignia = 'sm' | 'md' | 'lg' | 'xl';

type PropsInsignia = {
  numero: string;
  color?: string;
  cue?: boolean;
  tamano?: TamanoInsignia;
  className?: string;
};

const tamanos: Record<TamanoInsignia, { bola: string; texto: string }> = {
  sm: { bola: 'h-[22px] w-[22px] text-[9px]', texto: '' },
  md: { bola: 'h-7 w-7 text-[11px]', texto: '' },
  lg: { bola: 'h-12 w-12 text-lg', texto: '' },
  xl: { bola: 'h-[60px] w-[60px] text-[22px]', texto: '' },
};

/** Bola numerada del prototipo, sin degradados (regla de interfaz). */
export function Insignia({ numero, color = '#888888', cue, tamano = 'md', className = '' }: PropsInsignia) {
  const t = tamanos[tamano];
  return (
    <span
      className={[
        'relative flex shrink-0 items-center justify-center rounded-full',
        'shadow-[0_0_0_1px_rgba(0,0,0,0.5)]',
        t.bola,
        className,
      ].join(' ')}
      style={{ backgroundColor: color }}
      aria-hidden
    >
      <i
        className={[
          'flex items-center justify-center rounded-full font-bold not-italic',
          cue ? 'bg-transparent text-[#222222]' : 'h-[56%] w-[56%] bg-[#f6f4ec] text-[#111111]',
          t.texto,
        ].join(' ')}
      >
        {numero}
      </i>
    </span>
  );
}