import { Icons } from '@/components/Icons'
import MaxWidthWrapper from '@/components/MaxWidthWrapper'
import Phone from '@/components/Phone'
import { Reviews } from '@/components/Reviews'
import { buttonVariants } from '@/components/ui/button'
import { getMessages, type Locale } from '@/lib/i18n'
import { ArrowRight, Check, Star } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import snake1 from '@public/snake-1.png'
import snake2 from '@public/snake-2.png'
import user1 from '@public/users/user-1.png'
import user2 from '@public/users/user-2.png'
import user3 from '@public/users/user-3.png'
import user4 from '@public/users/user-4.jpg'
import user5 from '@public/users/user-5.jpg'
import yourImage from '@public/your-image.png'
import yourImageEs from '@public/your-image-es.png'
import line from '@public/line.png'
import arrow from '@public/arrow.png'
import horse from '@public/horse.jpg'
import horsePhone from '@public/horse_phone.jpg'
import testimonial1 from '@public/testimonials/1.jpg'

// Avatares de la portada: se muestran a 40 px, se descargan a ese tamaño (antes, hasta 960 KB cada uno)
const AVATARS = [user1, user2, user3, user4, user5]

export default function HomeControl({ locale }: { locale: Locale }) {
  const t = getMessages(locale).home

  return (
    <div className='bg-slate-50 grainy-light'>
      <section>
        <MaxWidthWrapper className='pb-24 pt-10 lg:grid lg:grid-cols-3 sm:pb-32 lg:gap-x-0 xl:gap-x-8 lg:pt-24 xl:pt-32 lg:pb-52'>
          <div className='col-span-2 px-6 lg:px-0 lg:pt-4'>
            <div className='relative mx-auto text-center lg:text-left flex flex-col items-center lg:items-start'>
              <div className='w-28 mb-4 hidden lg:block'>
                <Image
                  src={snake1}
                  sizes='112px'
                  className='w-full h-28 object-contain drop-shadow-sm'
                  alt=''
                />
              </div>
              <h1 className='relative w-fit tracking-tight text-balance mt-2 font-bold !leading-tight text-gray-900 text-5xl md:text-6xl lg:text-7xl'>
                {t.heroTitlePrefix}{' '}
                <span className='bg-green-600 px-2 text-white'>
                  {t.heroTitleHighlight}
                </span>{' '}
                {t.heroTitleSuffix}
              </h1>
              <p className='mt-8 text-lg lg:pr-10 max-w-prose text-center lg:text-left text-balance md:text-wrap'>
                {t.heroSubtitleBefore}{' '}
                <span className='font-semibold'>{t.heroSubtitleBold}</span>
                {t.heroSubtitleAfter}
              </p>

              <ul className='mt-8 space-y-2 text-left font-medium flex flex-col items-start'>
                <li className='flex gap-1.5 items-center text-left'>
                  <Check className='h-5 w-5 shrink-0 text-green-600' />
                  {t.bullet1}
                </li>
                <li className='flex gap-1.5 items-center text-left'>
                  <Check className='h-5 w-5 shrink-0 text-green-600' />
                  {t.bullet2}
                </li>
                <li className='flex gap-1.5 items-center text-left'>
                  <Check className='h-5 w-5 shrink-0 text-green-600' />
                  {t.bullet3}
                </li>
              </ul>

              <div className='mt-12 flex flex-col sm:flex-row items-center sm:items-start gap-5'>
                <div className='flex -space-x-4'>
                  {AVATARS.map((avatar, i) => (
                    <Image
                      key={i}
                      src={avatar}
                      sizes='40px'
                      className='inline-block object-cover h-10 w-10 rounded-full ring-2 ring-slate-100'
                      alt=''
                    />
                  ))}
                </div>

                <div className='flex flex-col justify-between items-center sm:items-start'>
                  <div className='flex gap-0.5'>
                    <Star className='h-4 w-4 text-green-600 fill-green-600' />
                    <Star className='h-4 w-4 text-green-600 fill-green-600' />
                    <Star className='h-4 w-4 text-green-600 fill-green-600' />
                    <Star className='h-4 w-4 text-green-600 fill-green-600' />
                    <Star className='h-4 w-4 text-green-600 fill-green-600' />
                  </div>

                  <p>
                    <span className='font-semibold'>1.250</span>{' '}
                    {t.happyCustomers}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className='col-span-full lg:col-span-1 w-full flex justify-center px-8 sm:px-16 md:px-0 mt-32 lg:mx-0 lg:mt-20 h-fit'>
            <div className='relative md:max-w-xl'>
              <Image
                src={locale === 'es' ? yourImageEs : yourImage}
                sizes='208px'
                className='absolute w-40 lg:w-52 left-56 -top-20 select-none hidden sm:block lg:hidden xl:block'
                alt=''
              />
              <Image
                src={line}
                sizes='80px'
                className='absolute w-20 -left-6 -bottom-6 select-none'
                alt=''
              />
              <Phone className='w-64' imgSrc={testimonial1} sizes='256px' priority />
            </div>
          </div>
        </MaxWidthWrapper>
      </section>

      <section className='bg-slate-100 grainy-dark py-24'>
        <MaxWidthWrapper className='flex flex-col items-center gap-16 sm:gap-32'>
          <div className='flex flex-col lg:flex-row items-center gap-4 sm:gap-6'>
            <h2 className='order-1 mt-2 tracking-tight text-center text-balance !leading-tight font-bold text-5xl md:text-6xl text-gray-900'>
              {t.whatOthersSay}{' '}
              <span className='relative px-2'>
                {t.customersWord}{' '}
                <Icons.underline className='hidden sm:block pointer-events-none absolute inset-x-0 -bottom-6 text-green-500' />
              </span>
            </h2>
            <Image
              src={snake2}
              sizes='96px'
              className='w-24 order-0 lg:order-2'
              alt=''
            />
          </div>

          <div className='mx-auto grid max-w-2xl grid-cols-1 px-4 lg:mx-0 lg:max-w-none lg:grid-cols-2 gap-y-16'>
            <div className='flex flex-auto flex-col gap-4 lg:pr-8 xl:pr-20'>
              <div className='flex gap-0.5 mb-2'>
                <Star className='h-5 w-5 text-green-600 fill-green-600' />
                <Star className='h-5 w-5 text-green-600 fill-green-600' />
                <Star className='h-5 w-5 text-green-600 fill-green-600' />
                <Star className='h-5 w-5 text-green-600 fill-green-600' />
                <Star className='h-5 w-5 text-green-600 fill-green-600' />
              </div>
              <div className='text-lg leading-8 flex-1'>
                <p>
                  {t.review1Before}
                  <span className='p-0.5 bg-slate-800 text-white'>
                    {t.review1Highlight}
                  </span>
                  {t.review1After}
                </p>
              </div>
              <div className='flex gap-4 mt-auto pt-2'>
                <Image
                  className='rounded-full h-12 w-12 object-cover'
                  src={user1}
                  sizes='48px'
                  alt=''
                />
                <div className='flex flex-col'>
                  <p className='font-semibold'>{t.review1Author}</p>
                  <div className='flex gap-1.5 items-center text-zinc-600'>
                    <Check className='h-4 w-4 stroke-[3px] text-green-600' />
                    <p className='text-sm'>{t.verifiedPurchase}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className='flex flex-auto flex-col gap-4 lg:pr-8 xl:pr-20'>
              <div className='flex gap-0.5 mb-2'>
                <Star className='h-5 w-5 text-green-600 fill-green-600' />
                <Star className='h-5 w-5 text-green-600 fill-green-600' />
                <Star className='h-5 w-5 text-green-600 fill-green-600' />
                <Star className='h-5 w-5 text-green-600 fill-green-600' />
                <Star className='h-5 w-5 text-green-600 fill-green-600' />
              </div>
              <div className='text-lg leading-8 flex-1'>
                <p>
                  {t.review2Before}
                  <span className='p-0.5 bg-slate-800 text-white'>
                    {t.review2Highlight}
                  </span>
                  {t.review2After}
                </p>
              </div>
              <div className='flex gap-4 mt-auto pt-2'>
                <Image
                  className='rounded-full h-12 w-12 object-cover'
                  src={user4}
                  sizes='48px'
                  alt=''
                />
                <div className='flex flex-col'>
                  <p className='font-semibold'>{t.review2Author}</p>
                  <div className='flex gap-1.5 items-center text-zinc-600'>
                    <Check className='h-4 w-4 stroke-[3px] text-green-600' />
                    <p className='text-sm'>{t.verifiedPurchase}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </MaxWidthWrapper>

        <div className='pt-16'>
          <Reviews />
        </div>
      </section>

      <section>
        <MaxWidthWrapper className='py-24'>
          <div className='mb-12 px-6 lg:px-8'>
            <div className='mx-auto max-w-2xl sm:text-center'>
              <h2 className='order-1 mt-2 tracking-tight text-center text-balance !leading-tight font-bold text-5xl md:text-6xl text-gray-900'>
                {t.ctaTitleBefore}{' '}
                <span className='relative px-2 bg-green-600 text-white'>
                  {t.ctaTitleHighlight}
                </span>{' '}
                {t.ctaTitleAfter}
              </h2>
            </div>
          </div>

          <div className='mx-auto max-w-6xl px-6 lg:px-8'>
            <div className='relative flex flex-col items-center md:grid grid-cols-2 gap-40'>
              <Image
                src={arrow}
                unoptimized
                className='absolute top-[25rem] md:top-1/2 -translate-y-1/2 z-10 left-1/2 -translate-x-1/2 rotate-90 md:rotate-0'
                alt=''
              />

              <div className='relative h-80 md:h-full w-full md:justify-self-end max-w-sm rounded-xl bg-gray-900/5 ring-inset ring-gray-900/10 lg:rounded-2xl'>
                <Image
                  src={horse}
                  sizes='(max-width: 640px) 90vw, 384px'
                  className='rounded-md object-cover bg-white shadow-2xl ring-1 ring-gray-900/10 h-full w-full'
                  alt=''
                />
              </div>

              <Phone className='w-60' imgSrc={horsePhone} sizes='240px' />
            </div>
          </div>

          <ul className='mx-auto mt-12 max-w-prose sm:text-lg space-y-2 w-fit'>
            <li className='w-fit'>
              <Check className='h-5 w-5 text-green-600 inline mr-1.5' />
              {t.ctaBullet1}
            </li>
            <li className='w-fit'>
              <Check className='h-5 w-5 text-green-600 inline mr-1.5' />
              {t.ctaBullet2}
            </li>
            <li className='w-fit'>
              <Check className='h-5 w-5 text-green-600 inline mr-1.5' />
              {t.ctaBullet3}
            </li>
            <li className='w-fit'>
              <Check className='h-5 w-5 text-green-600 inline mr-1.5' />
              {t.ctaBullet4}
            </li>
          </ul>

          <div className='mt-2 flex justify-center'>
            <Link
              className={buttonVariants({
                size: 'lg',
                className: 'mx-auto mt-8',
              })}
              href='/configure/upload'>
              {t.ctaButton} <ArrowRight className='h-4 w-4 ml-1.5' />
            </Link>
          </div>
        </MaxWidthWrapper>
      </section>
    </div>
  )
}
