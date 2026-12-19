'use client'

import MaxWidthWrapper from '@/components/MaxWidthWrapper'
import { useLocale } from '@/components/LanguageContext'
import { buttonVariants } from '@/components/ui/button'
import Link from 'next/link'

// Página 404 en el idioma del cliente (la de Next.js venía solo en inglés)
export default function NotFound() {
  const { t } = useLocale()

  return (
    <MaxWidthWrapper className='flex flex-1 flex-col items-center justify-center py-24 text-center'>
      <p className='text-sm font-semibold text-primary'>404</p>
      <h1 className='mt-2 text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl'>
        {t.notFound.title}
      </h1>
      <p className='mt-4 max-w-md text-zinc-600'>{t.notFound.desc}</p>
      <div className='mt-8 flex flex-wrap justify-center gap-3'>
        <Link href='/configure/upload' className={buttonVariants()}>
          {t.notFound.cta}
        </Link>
        <Link href='/' className={buttonVariants({ variant: 'outline' })}>
          {t.notFound.home}
        </Link>
      </div>
    </MaxWidthWrapper>
  )
}
