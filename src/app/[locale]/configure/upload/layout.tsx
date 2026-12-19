import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { getMessages, normalizeLocale } from '@/lib/i18n'
import { pageMetadata } from '@/lib/utils'

// El paso 1 es un componente de cliente: su título y descripción se definen aquí
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale)
  const t = getMessages(locale).meta

  return pageMetadata({
    title: t.uploadTitle,
    description: t.uploadDescription,
    path: '/configure/upload',
    locale,
  })
}

export default function UploadLayout({ children }: { children: ReactNode }) {
  return children
}
