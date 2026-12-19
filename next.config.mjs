// Cabeceras de seguridad que no afectan a Clerk, Wompi ni Cloudinary
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Neon's WebSocket driver needs the real `ws` implementation at runtime;
  // bundling it breaks its native addon detection ("mask is not a function").
  serverExternalPackages: [
    'ws',
    '@neondatabase/serverless',
    '@prisma/adapter-neon',
  ],
  poweredByHeader: false,
  images: {
    // AVIF primero (la más liviana) y WebP para el resto de navegadores
    formats: ['image/avif', 'image/webp'],
    // Las imágenes optimizadas se guardan 31 días en la CDN en lugar de 60 segundos
    minimumCacheTTL: 2678400,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
        pathname: '/**',
      },
    ],
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }]
  },
}

export default nextConfig
