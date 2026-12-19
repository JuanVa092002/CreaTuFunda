import { type ClassValue, clsx } from 'clsx'
import { Metadata } from 'next'
import { twMerge } from 'tailwind-merge'
import { OG_IMAGE, SITE_NAME, SITE_URL } from './site'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const formatPrice = (price: number) => {
  const formatter = new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  })

  return formatter.format(price)
}

type MetadataInput = {
  title?: string
  description?: string
  // Ruta canónica (p. ej. '/configure/upload'); las de diseños y pedidos no se indexan
  path?: string
  locale?: string
  noIndex?: boolean
}

const ogLocale = (locale?: string) => (locale === 'en' ? 'en_US' : 'es_CO')

// Metadatos comunes del sitio: los define el layout raíz de cada idioma
export function constructMetadata({
  title = 'CreaTuFunda | Fundas personalizadas para iPhone con tu foto',
  description = 'Diseña tu funda personalizada para iPhone con tu propia foto en segundos.',
  locale = 'es',
}: MetadataInput = {}): Metadata {
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: title, template: `%s | ${SITE_NAME}` },
    description,
    applicationName: SITE_NAME,
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      locale: ogLocale(locale),
      title,
      description,
      images: [{ ...OG_IMAGE, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [OG_IMAGE.url],
    },
    icons: {
      icon: [
        { url: '/favicon.ico', sizes: '48x48' },
        { url: '/icon-192.png', type: 'image/png', sizes: '192x192' },
      ],
      apple: [{ url: '/apple-touch-icon.png', sizes: '180x180' }],
    },
    manifest: '/manifest.webmanifest',
    formatDetection: { telephone: false, email: false, address: false },
  }
}

// Metadatos de una página concreta: título, URL canónica y si los buscadores la indexan
export function pageMetadata({
  title,
  description,
  path,
  locale = 'es',
  noIndex = false,
}: MetadataInput & { title: string }): Metadata {
  const fullTitle = `${title} | ${SITE_NAME}`

  return {
    title,
    ...(description ? { description } : {}),
    ...(path ? { alternates: { canonical: path } } : {}),
    ...(noIndex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      locale: ogLocale(locale),
      title: fullTitle,
      ...(description ? { description } : {}),
      ...(path ? { url: path } : {}),
      images: [{ ...OG_IMAGE, alt: fullTitle }],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      ...(description ? { description } : {}),
      images: [OG_IMAGE.url],
    },
  }
}
