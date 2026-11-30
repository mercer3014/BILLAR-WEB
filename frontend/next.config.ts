import type { NextConfig } from 'next';

const apiOrigen = process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/v1\/?$/, '') ?? 'http://localhost:3020';

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  images: {
    remotePatterns: [{ protocol: 'http', hostname: 'localhost', pathname: '/api/v1/archivos/**' }],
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