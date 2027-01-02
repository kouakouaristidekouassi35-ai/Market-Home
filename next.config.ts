import type { NextConfig } from 'next'

const dev = process.env.NODE_ENV !== 'production'
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ')

const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ['sharp', 'postgres'],
  experimental: { serverActions: { bodySizeLimit: '9mb' } },
  images: {
    localPatterns: [{ pathname: '/media/**' }, { pathname: '/photos/**' }, { pathname: '/fetes/**' }, { pathname: '/objets/**' }, { pathname: '/sac/**' }],
    formats: ['image/avif', 'image/webp'],
    qualities: [60, 75],
    minimumCacheTTL: 2678400,
  },
  // Anciennes adresses de markethome.app
  redirects: async () => [
    { source: '/marketplace/:rest*', destination: '/supermarket', permanent: true },
    { source: '/boutique/:slug', destination: '/boutiques/:slug', permanent: true },
    { source: '/restaurant/:slug', destination: '/food/restaurants/:slug', permanent: true },
    { source: '/vendeur/:rest*', destination: '/partenaire', permanent: false },
  ],
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: csp },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'geolocation=(self), camera=(), microphone=()' },
        { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
      ],
    },
  ],
}
export default config
