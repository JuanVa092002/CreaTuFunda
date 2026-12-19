import type { Metadata } from 'next'
import { Suspense } from 'react'
import { getMessages, normalizeLocale } from '@/lib/i18n'
import { pageMetadata } from '@/lib/utils'
import ThankYou from './ThankYou'

// Confirmación de un pedido: no se indexa en buscadores
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale)
  return pageMetadata({ title: getMessages(locale).meta.thankYouTitle, locale, noIndex: true })
}

const Page = () => {
  return (
    <Suspense>
      <ThankYou />
    </Suspense>
  )
}

export default Page
