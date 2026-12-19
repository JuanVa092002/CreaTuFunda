import type { ImageLoaderProps } from 'next/image'

// Fotos y diseños de los clientes viven en Cloudinary: se piden ya redimensionadas
// y en el formato más liviano que acepte el navegador (WebP/AVIF), desde su CDN.
const CLOUDINARY_UPLOAD = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(v\d+\/.+)$/

export function isCloudinaryUrl(src: unknown): src is string {
  return typeof src === 'string' && CLOUDINARY_UPLOAD.test(src)
}

export function cloudinaryUrl(src: string, { width, quality }: { width: number; quality?: number }) {
  const match = src.match(CLOUDINARY_UPLOAD)
  // URL sin versión o ya transformada: se usa tal cual
  if (!match) return src
  const q = quality ? `q_${quality}` : 'q_auto'
  return `${match[1]}f_auto,${q},c_limit,w_${Math.round(width)}/${match[2]}`
}

export function cloudinaryLoader({ src, width, quality }: ImageLoaderProps) {
  return cloudinaryUrl(src, { width, quality })
}
