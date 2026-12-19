'use client'

import MaxWidthWrapper from '@/components/MaxWidthWrapper'
import { useLocale } from '@/components/LanguageContext'
import { buttonVariants } from '@/components/ui/button'
import Link from 'next/link'
import { useEffect } from 'react'

// Si una página falla, el cliente ve un mensaje claro y puede reintentar
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const { t } = useLocale()

  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <MaxWidthWrapper className='flex flex-1 flex-col items-center justify-center py-24 text-center'>
      <h1 className='text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl'>
        {t.errorPage.title}
      </h1>
      <p className='mt-4 max-w-md text-zinc-600'>{t.errorPage.desc}</p>
      <div className='mt-8 flex flex-wrap justify-center gap-3'>
        <button type='button' onClick={reset} className={buttonVariants()}>
          {t.errorPage.retry}
        </button>
        <Link href='/' className={buttonVariants({ variant: 'outline' })}>
          {t.errorPage.home}
        </Link>
      </div>
    </MaxWidthWrapper>
  )
}
