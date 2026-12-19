import type { Metadata } from 'next'
import { db } from '@/db'
import { getMessages, normalizeLocale } from '@/lib/i18n'
import { pageMetadata } from '@/lib/utils'
import { getSessionUser, isAuthConfigured } from '@/lib/auth'
import { isPaymentsEnabled } from '@/lib/stripe'
import { getWompiUsdToCopRate, isWompiEnabled } from '@/lib/wompi'
import { notFound, redirect } from 'next/navigation'
import DesignPreview from './DesignPreview'

interface PageProps {
  searchParams: Promise<{
    [key: string]: string | string[] | undefined
  }>
}

// Diseño de un cliente: no se indexa en buscadores
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale)
  return pageMetadata({ title: getMessages(locale).meta.previewTitle, locale, noIndex: true })
}

const Page = async ({ searchParams }: PageProps) => {
  const { id } = await searchParams

  if (!id || typeof id !== 'string') {
    return notFound()
  }

  const configuration = await db.configuration.findUnique({
    where: { id },
  })

  if (!configuration) {
    return notFound()
  }

  // Si el diseño quedó a medias (p. ej. se abrió el resumen antes de terminar),
  // se vuelve al editor en lugar de mostrar una funda incompleta
  const { croppedImageUrl, model, color, material, finish } = configuration
  if (!croppedImageUrl || !model || !color || !material || !finish) {
    redirect(`/configure/design?id=${configuration.id}`)
  }

  const user = await getSessionUser()

  return (
    <DesignPreview
      configuration={configuration}
      user={user}
      authEnabled={isAuthConfigured}
      paymentsEnabled={isPaymentsEnabled()}
      wompiEnabled={isWompiEnabled()}
      usdToCopRate={getWompiUsdToCopRate()}
    />
  )
}

export default Page
