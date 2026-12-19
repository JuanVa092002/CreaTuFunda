import Link from 'next/link'
import MaxWidthWrapper from './MaxWidthWrapper'
import { buttonVariants } from './ui/button'
import { ArrowRight } from 'lucide-react'
import { isAuthConfigured } from '@/lib/auth-config'
import { getMessages, type Locale } from '@/lib/i18n'
import LanguageToggle from './LanguageToggle'
import NavbarAuth from './NavbarAuth'

// Estática (se genera una vez por idioma): la parte que depende de la sesión es NavbarAuth
const Navbar = ({ locale }: { locale: Locale }) => {
  const t = getMessages(locale).navbar

  return (
    <nav className='sticky z-[100] h-14 inset-x-0 top-0 w-full border-b border-gray-200 bg-white/75 backdrop-blur-lg transition-all'>
      <MaxWidthWrapper>
        <div className='flex h-14 items-center justify-between border-b border-zinc-200'>
          <Link href='/' className='flex z-40 font-semibold'>
            Crea<span className='text-green-700'>TuFunda</span>
          </Link>

          <div className='h-full flex items-center space-x-2 sm:space-x-4'>
            <LanguageToggle />
            {isAuthConfigured ? (
              <NavbarAuth
                labels={{ signUp: t.signUp, login: t.login, dashboard: t.dashboard }}
              />
            ) : null}

            <Link
              href='/configure/upload'
              className={buttonVariants({
                size: 'sm',
                className: 'hidden sm:flex items-center gap-1',
              })}>
              {t.createCase}
              <ArrowRight className='ml-1.5 h-5 w-5' />
            </Link>
          </div>
        </div>
      </MaxWidthWrapper>
    </nav>
  )
}

export default Navbar
