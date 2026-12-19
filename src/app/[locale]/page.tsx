import type { Metadata } from 'next'
import HomeControl from '@/components/home/HomeControl'
import { BASE_PRICE, PRODUCT_PRICES } from '@/config/products'
import { getMessages, normalizeLocale, type Locale } from '@/lib/i18n'
import { OG_IMAGE, SITE_NAME, SITE_URL } from '@/lib/site'

export const metadata: Metadata = {
  alternates: { canonical: '/' },
}

// Datos estructurados para buscadores: la tienda, el sitio y el producto con su
// rango de precios real (sin calificaciones: solo se publicarían si fueran reales)
function structuredData(locale: Locale) {
  const t = getMessages(locale).meta
  const lowPrice = BASE_PRICE / 100
  const highPrice =
    (BASE_PRICE +
      Math.max(...Object.values(PRODUCT_PRICES.material)) +
      Math.max(...Object.values(PRODUCT_PRICES.finish))) /
    100

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: SITE_NAME,
        url: SITE_URL,
        logo: `${SITE_URL}/icon-512.png`,
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        name: SITE_NAME,
        url: SITE_URL,
        inLanguage: locale === 'en' ? 'en' : 'es-CO',
        publisher: { '@id': `${SITE_URL}/#organization` },
      },
      {
        '@type': 'Product',
        '@id': `${SITE_URL}/#product`,
        name: t.productName,
        description: t.productDescription,
        image: `${SITE_URL}${OG_IMAGE.url}`,
        brand: { '@type': 'Brand', name: SITE_NAME },
        offers: {
          '@type': 'AggregateOffer',
          priceCurrency: 'COP',
          lowPrice,
          highPrice,
          availability: 'https://schema.org/InStock',
          url: `${SITE_URL}/configure/upload`,
        },
      },
    ],
  }
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const locale = normalizeLocale((await params).locale)

  return (
    <>
      <script
        type='application/ld+json'
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData(locale)).replace(/</g, '\\u003c'),
        }}
      />
      <HomeControl locale={locale} />
    </>
  )
}
