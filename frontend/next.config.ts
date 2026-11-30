import type { NextConfig } from 'next';

const apiOrigen = process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/v1\/?$/, '') ?? 'http://localhost:3020';

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  images: {
    // Las fotos ya se guardan comprimidas en WebP al subirlas, y las subidas exigen sesión:
    // el optimizador de Vercel las pediría sin cookie. Se sirven tal cual.
    unoptimized: true,
  },
  async rewrites() {
    return [
      {
        source: '/api/v1/archivos/:path*',
        destination: `${apiOrigen}/api/v1/archivos/:path*`,
      },
    ];
  },
};

export default config;