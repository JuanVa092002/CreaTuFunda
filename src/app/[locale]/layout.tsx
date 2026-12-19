import type { Metadata, Viewport } from 'next'
import { Recursive } from 'next/font/google'
import { notFound } from 'next/navigation'
import '../globals.css'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import { Toaster } from '@/components/ui/toaster'
import Providers from '@/components/Providers'
import AuthProvider from '@/components/AuthProvider'
import { LanguageProvider } from '@/components/LanguageContext'
import { constructMetadata } from '@/lib/utils'
import { isAuthConfigured } from '@/lib/auth-config'
import { getMessages, isLocale, LOCALES } from '@/lib/i18n'
import { SESSION_HINT_SCRIPT } from '@/lib/session-hint'

const recursive = Recursive({ subsets: ['latin'], display: 'swap' })

/**
 * Cada idioma se genera una sola vez al publicar (es y en) y se sirve desde la
 * CDN; el middleware elige la versión según la cookie de idioma sin cambiar la
 * URL. La sesión de Clerk se resuelve en el navegador (barra superior), y las
 * páginas que dependen del usuario o de la base de datos siguen siendo dinámicas.
 */
export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }))
}

export const viewport: Viewport = {
  themeColor: '#15803d',
}

type LayoutProps = {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}

export async function generateMetadata({
  params,
}: Omit<LayoutProps, 'children'>): Promise<Metadata> {
  const { locale } = await params
  const t = getMessages(isLocale(locale) ? locale : 'es').meta

  return constructMetadata({ title: t.title, description: t.description, locale })
}

export default async function RootLayout({ children, params }: LayoutProps) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()

  const html = (
    // El script de abajo marca <html> antes de pintar si hay sesión de Clerk
    <html lang={locale} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SESSION_HINT_SCRIPT }} />
      </head>
      <body className={recursive.className}>
        <LanguageProvider initialLocale={locale}>
          <Navbar locale={locale} />

          <main className='flex grainy-light flex-col min-h-[calc(100vh-3.5rem-1px)]'>
            <div className='flex-1 flex flex-col h-full'>
              <Providers>{children}</Providers>
            </div>
            <Footer />
          </main>

          <Toaster />
        </LanguageProvider>
      </body>
    </html>
  )

  // ClerkProvider falla sin clave pública, así que solo se monta cuando hay inicio de sesión
  if (!isAuthConfigured) return html

  return <AuthProvider locale={locale}>{html}</AuthProvider>
}
