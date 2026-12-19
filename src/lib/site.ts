// Dirección pública de la tienda: la usan las URL canónicas, el sitemap y las vistas previas en redes
export const SITE_NAME = 'CreaTuFunda'

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SERVER_URL || 'https://creatufunda.vercel.app'
).replace(/\/+$/, '')

// Imagen para redes (1200x630); la de antes pesaba 619 KB y WhatsApp descarta las de más de ~300 KB
export const OG_IMAGE = {
  url: '/og-image.jpg',
  width: 1200,
  height: 630,
}
