'use client'

import { cn } from '@/lib/utils'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { useLocale } from './LanguageContext'
import snake1 from '@public/snake-1.png'
import snake2 from '@public/snake-2.png'
import snake3 from '@public/snake-3.png'

const STEP_URLS = ['/upload', '/design', '/preview']
// Se muestran a 80 px: antes se descargaban los originales de 600 px (705 KB entre las tres)
const STEP_IMAGES = [snake1, snake2, snake3]

// El id del diseño solo se conoce en el navegador. En el HTML pregenerado los pasos se
// dibujan igual (sin enlaces) para que el contenido de abajo no salte al cargar.
export const StepsFallback = () => <StepList configId={null} />

const Steps = () => <StepList configId={useSearchParams().get('id')} />

const StepList = ({ configId }: { configId: string | null }) => {
  const pathname = usePathname()
  const { t } = useLocale()
  const steps = t.steps.map((s, i) => ({ ...s, url: STEP_URLS[i] }))

  return (
    <ol className='rounded-md bg-white lg:flex lg:rounded-none lg:border-l lg:border-r lg:border-gray-200'>
      {steps.map((step, i) => {
        const isCurrent = pathname.endsWith(step.url)
        const isCompleted = steps.slice(i + 1).some((s) =>
          pathname.endsWith(s.url)
        )
        // Un paso ya completado se puede volver a abrir (el diseño conserva lo elegido)
        const href = isCompleted
          ? step.url === '/upload'
            ? '/configure/upload'
            : configId
            ? `/configure${step.url}?id=${configId}`
            : null
          : null

        return (
          <li key={step.name} className='relative overflow-hidden lg:flex-1'>
            <div>
              <span
                className={cn(
                  'absolute left-0 top-0 h-full w-1 bg-zinc-400 lg:bottom-0 lg:top-auto lg:h-1 lg:w-full',
                  {
                    'bg-zinc-700': isCurrent,
                    'bg-primary': isCompleted,
                  }
                )}
                aria-hidden='true'
              />

              <StepWrapper
                href={href}
                className={cn(
                  i !== 0 ? 'lg:pl-9' : '',
                  'flex items-center px-6 py-4 text-sm font-medium',
                  href && 'hover:bg-zinc-50 transition-colors'
                )}>
                <span className='flex-shrink-0'>
                  <Image
                    src={STEP_IMAGES[i]}
                    sizes='80px'
                    priority
                    alt=''
                    className={cn(
                      'flex h-20 w-20 object-contain items-center justify-center',
                      {
                        'border-none': isCompleted,
                        'border-zinc-700': isCurrent,
                      }
                    )}
                  />
                </span>

                <span className='ml-4 h-full mt-0.5 flex min-w-0 flex-col justify-center'>
                  <span
                    className={cn('text-sm font-semibold text-zinc-700', {
                      'text-primary': isCompleted,
                      'text-zinc-700': isCurrent,
                    })}>
                    {step.name}
                  </span>
                  <span className='text-sm text-zinc-500'>
                    {step.description}
                  </span>
                </span>
              </StepWrapper>

              {/* separator */}
              {i !== 0 ? (
                <div className='absolute inset-0 hidden w-3 lg:block'>
                  <svg
                    className='h-full w-full text-gray-300'
                    viewBox='0 0 12 82'
                    fill='none'
                    preserveAspectRatio='none'>
                    <path
                      d='M0.5 0V31L10.5 41L0.5 51V82'
                      stroke='currentcolor'
                      vectorEffect='non-scaling-stroke'
                    />
                  </svg>
                </div>
              ) : null}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

const StepWrapper = ({
  href,
  className,
  children,
}: {
  href: string | null
  className?: string
  children: React.ReactNode
}) =>
  href ? (
    <Link href={href} className={className}>
      {children}
    </Link>
  ) : (
    <span className={className}>{children}</span>
  )

export default Steps
