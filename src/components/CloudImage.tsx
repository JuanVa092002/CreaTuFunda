'use client'

import Image, { type ImageProps } from 'next/image'
import { cloudinaryLoader, isCloudinaryUrl } from '@/lib/cloudinary-image'

/**
 * next/image que elige cómo optimizar cada imagen:
 * - Cloudinary (fotos y diseños de clientes): Cloudinary la redimensiona y la sirve en WebP/AVIF.
 * - blob: o data: (imágenes generadas en el navegador): se muestran tal cual.
 * - Imágenes propias del sitio: el optimizador de Vercel.
 */
export default function CloudImage(props: ImageProps) {
  const { src } = props

  if (isCloudinaryUrl(src)) return <Image {...props} loader={cloudinaryLoader} />
  if (typeof src === 'string' && /^(blob|data):/.test(src)) return <Image {...props} unoptimized />

  return <Image {...props} />
}
