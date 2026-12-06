import Image from 'next/image';

type TamanoMarca = 'sm' | 'md' | 'lg';

const tamanos: Record<TamanoMarca, { ancho: number; alto: number }> = {
  sm: { ancho: 32, alto: 32 },
  md: { ancho: 36, alto: 36 },
  lg: { ancho: 72, alto: 72 },
};

export function MarcaElJunte({ tamano = 'md', className = '' }: { tamano?: TamanoMarca; className?: string }) {
  const size = tamanos[tamano];
  return (
    <Image
      src="/demo/logo-el-junte.png"
      alt="Billar El Junte"
      width={size.ancho}
      height={size.alto}
      priority
      className={['shrink-0 rounded-full object-contain', className].join(' ')}
    />
  );
}
