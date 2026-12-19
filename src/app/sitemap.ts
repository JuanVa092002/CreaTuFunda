import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site'

// Solo las páginas públicas: los diseños y pedidos son de cada cliente
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date()

  return [
    { url: `${SITE_URL}/`, lastModified, changeFrequency: 'weekly', priority: 1 },
    {
      url: `${SITE_URL}/configure/upload`,
      lastModified,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
  ]
}
