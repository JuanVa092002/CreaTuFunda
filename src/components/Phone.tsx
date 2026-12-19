import { cn } from '@/lib/utils'
import Image, { type StaticImageData } from 'next/image'
import { HTMLAttributes } from 'react'
import CloudImage from './CloudImage'
import templateWhite from '@public/phone-template-white-edges.png'
import templateDark from '@public/phone-template-dark-edges.png'

interface PhoneProps extends HTMLAttributes<HTMLDivElement> {
  imgSrc: string | StaticImageData
  dark?: boolean
  model?: string | null
  // Ancho con que se muestra el teléfono: decide qué tamaño de imagen descarga el navegador
  sizes?: string
  // Para el teléfono que se ve al abrir la página
  priority?: boolean
  alt?: string
}

const Phone = ({
  imgSrc,
  className,
  dark = false,
  model,
  sizes = '(max-width: 768px) 80vw, 320px',
  priority = false,
  alt = '',
  ...props
}: PhoneProps) => {
  return (
    <div
      className={cn(
        'relative pointer-events-none z-50 overflow-hidden',
        model && 'rounded-[13.2%/6.4%]',
        className
      )}
      {...props}>
      {model ? (
        <Image
          src={`/phone-templates/${model}.png`}
          width={896}
          height={1831}
          sizes={sizes}
          priority={priority}
          className='pointer-events-none z-50 select-none'
          alt=''
        />
      ) : (
        <Image
          src={dark ? templateDark : templateWhite}
          sizes={sizes}
          priority={priority}
          className='pointer-events-none z-50 select-none'
          alt=''
        />
      )}

      <div className='absolute -z-10 inset-0'>
        <CloudImage
          src={imgSrc}
          fill
          sizes={sizes}
          priority={priority}
          className='object-cover'
          alt={alt}
        />
      </div>
    </div>
  )
}

export default Phone
