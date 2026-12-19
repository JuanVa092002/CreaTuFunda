'use client'

import { ClerkProvider } from '@clerk/nextjs'
import { esES } from '@clerk/localizations'
import type { ReactNode } from 'react'
import type { Locale } from '@/lib/locale'

// Las traducciones de Clerk (55 KB) viajan en el JavaScript, que el navegador guarda
// en caché, y no dentro del HTML de cada página. En inglés se usa el idioma propio de Clerk.
const appearance = {
  variables: {
    colorPrimary: '#15803d',
    borderRadius: '0.5rem',
  },
}

export default function AuthProvider({
  locale,
  children,
}: {
  locale: Locale
  children: ReactNode
}) {
  return (
    <ClerkProvider localization={locale === 'es' ? esES : undefined} appearance={appearance}>
      {children}
    </ClerkProvider>
  )
}
