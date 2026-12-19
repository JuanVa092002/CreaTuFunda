import { SignUp } from '@clerk/nextjs'
import { Suspense } from 'react'
import type { Metadata } from 'next'
import { isAuthConfigured } from '@/lib/auth-config'
import { getMessages, normalizeLocale } from '@/lib/i18n'
import { pageMetadata } from '@/lib/utils'

// Acceso: no se indexa en buscadores
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale)
  return pageMetadata({ title: getMessages(locale).meta.signUpTitle, locale, noIndex: true })
}

export default function Page() {
  if (!isAuthConfigured) {
    return (
      <div className='flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-4'>
        <p className='max-w-md text-center text-sm text-zinc-600'>
          Authentication is not configured. Set NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
          and CLERK_SECRET_KEY to enable sign up.
        </p>
      </div>
    )
  }

  return (
    <div className='flex min-h-[calc(100vh-3.5rem)] items-center justify-center py-12'>
      <Suspense fallback={null}>
        <SignUp />
      </Suspense>
    </div>
  )
}
