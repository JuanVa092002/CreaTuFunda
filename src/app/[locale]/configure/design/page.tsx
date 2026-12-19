import type { Metadata } from 'next'
import { db } from '@/db'
import { buttonVariants } from '@/components/ui/button'
import { getMessages, normalizeLocale } from '@/lib/i18n'
import { pageMetadata } from '@/lib/utils'
import { Lock } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import DesignConfigurator from './DesignConfigurator'

interface PageProps {
  params: Promise<{ locale: string }>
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
  return pageMetadata({ title: getMessages(locale).meta.designTitle, locale, noIndex: true })
}

const Page = async ({ params, searchParams }: PageProps) => {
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

  // Un diseño ya pagado no se puede cambiar: lo que se imprime debe ser lo que se compró
  const paidOrder = await db.order.findFirst({
    where: { configurationId: configuration.id, isPaid: true },
    select: { id: true },
  })
  if (paidOrder) {
    const t = getMessages(normalizeLocale((await params).locale))
    return (
      <div className='mx-auto my-24 flex max-w-md flex-col items-center gap-4 text-center'>
        <div className='flex h-12 w-12 items-center justify-center rounded-full bg-green-50 text-green-700'>
          <Lock className='h-5 w-5' />
        </div>
        <h1 className='text-2xl font-bold tracking-tight text-gray-900'>{t.design.lockedTitle}</h1>
        <p className='text-zinc-600'>{t.design.lockedDesc}</p>
        <div className='mt-2 flex flex-wrap justify-center gap-3'>
          <Link href='/configure/upload' className={buttonVariants()}>
            {t.design.newDesign}
          </Link>
          <Link
            href={`/configure/preview?id=${configuration.id}`}
            className={buttonVariants({ variant: 'outline' })}>
            {t.design.viewSummary}
          </Link>
        </div>
      </div>
    )
  }

  const { imageUrl, width, height, color, customColorHex, model, material, finish } =
    configuration

  return (
    <DesignConfigurator
      configId={configuration.id}
      imageDimensions={{ width, height }}
      imageUrl={imageUrl}
      saved={{ color, customColorHex, model, material, finish }}
    />
  )
}

export default Page
