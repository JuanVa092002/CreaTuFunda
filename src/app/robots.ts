import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site'

// Las páginas de diseños y pedidos se pueden rastrear pero llevan "noindex";
// las API, el proxy de Clerk y el panel de administración ni se rastrean.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/__clerk/', '/dashboard'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
