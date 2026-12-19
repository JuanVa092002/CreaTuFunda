import { clerkMiddleware } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import type { NextFetchEvent, NextRequest } from 'next/server'
import { LOCALE_COOKIE, isLocale, normalizeLocale } from '@/lib/locale'

const isAuthConfigured = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY
)

const ONE_YEAR = 60 * 60 * 24 * 365

/**
 * Idioma sin cambiar la URL: cada página existe ya generada en /es/... y /en/...
 * (app/[locale]) y aquí se elige la versión según la cookie de idioma. Así la
 * portada y el paso 1 se sirven desde la CDN de Vercel en lugar de generarse en
 * cada visita, y las URL públicas siguen siendo las mismas de siempre.
 */
function routeByLocale(request: NextRequest) {
  const { pathname } = request.nextUrl

  // API, proxy de Clerk, archivos internos y cualquier archivo (robots.txt, sitemap.xml…)
  if (
    pathname.startsWith('/api/') ||
    pathname.startsWith('/trpc/') ||
    pathname.startsWith('/__clerk') ||
    pathname.startsWith('/_next/') ||
    pathname.startsWith('/_vercel/') ||
    /\/[^/]*\.[^/]+$/.test(pathname)
  ) {
    return NextResponse.next()
  }

  // Una URL con el idioma escrito (/en/configure/upload) guarda ese idioma y vuelve a la URL de siempre
  const [, first, ...rest] = pathname.split('/')
  if (isLocale(first)) {
    const url = request.nextUrl.clone()
    url.pathname = `/${rest.join('/')}`
    const response = NextResponse.redirect(url)
    response.cookies.set(LOCALE_COOKIE, first, {
      path: '/',
      maxAge: ONE_YEAR,
      sameSite: 'lax',
    })
    return response
  }

  const locale = normalizeLocale(request.cookies.get(LOCALE_COOKIE)?.value)
  const url = request.nextUrl.clone()
  url.pathname = `/${locale}${pathname === '/' ? '' : pathname}`
  return NextResponse.rewrite(url)
}

/**
 * `clerkMiddleware()` es lo que hace disponible `auth()` en componentes de servidor,
 * rutas y acciones; también atiende el proxy de Clerk (/__clerk) antes de llegar aquí.
 * Sin claves de Clerk, la tienda funciona sin inicio de sesión.
 */
const clerk = isAuthConfigured
  ? clerkMiddleware((_auth, request) => routeByLocale(request))
  : null

export default function middleware(request: NextRequest, event: NextFetchEvent) {
  if (!clerk) return routeByLocale(request)

  return clerk(request, event)
}

export const config = {
  matcher: [
    // Skip Next.js internals and static files, unless found in search params
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
    // Always run for Clerk-specific frontend API routes
    '/__clerk/(.*)',
  ],
}
