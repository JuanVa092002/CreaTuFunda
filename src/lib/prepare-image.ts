// Prepara la foto del cliente antes de subirla:
// - mide la imagen tal como la ve el navegador (ya girada según el EXIF del celular),
// - si es muy grande (peso o resolución), la reduce sin perder calidad visible para imprimir.

// Lo que aceptamos del usuario
export const MAX_INPUT_BYTES = 30 * 1024 * 1024
// Hasta este peso y resolución la foto se sube tal cual
const MAX_DIRECT_BYTES = 4 * 1024 * 1024
const MAX_DIMENSION = 3200
// Límite por archivo del plan de Cloudinary (10 MB) con margen
const MAX_UPLOAD_BYTES = 9.5 * 1024 * 1024

export class ImageReadError extends Error {}

export type PreparedImage = { file: File; width: number; height: number }

async function decode(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    if (!img.naturalWidth || !img.naturalHeight) throw new ImageReadError('empty image')
    return img
  } catch (error) {
    URL.revokeObjectURL(url)
    throw error instanceof ImageReadError ? error : new ImageReadError('decode failed')
  }
}

function hasTransparency(img: HTMLImageElement): boolean {
  const size = 256
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d', { willReadFrequently: true })
  if (!ctx) return true
  ctx.drawImage(img, 0, 0, size, size)
  const data = ctx.getImageData(0, 0, size, size).data
  for (let i = 3; i < data.length; i += 4) if (data[i] < 250) return true
  return false
}

function encode(
  img: HTMLImageElement,
  maxDim: number,
  type: 'image/png' | 'image/jpeg'
): Promise<{ blob: Blob; width: number; height: number }> {
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight))
  const width = Math.max(1, Math.round(img.naturalWidth * scale))
  const height = Math.max(1, Math.round(img.naturalHeight * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return Promise.reject(new ImageReadError('no canvas'))
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, width, height)
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve({ blob, width, height }) : reject(new ImageReadError('encode failed'))),
      type,
      0.92
    )
  )
}

export async function prepareImageForUpload(file: File): Promise<PreparedImage> {
  const img = await decode(file)
  try {
    const width = img.naturalWidth
    const height = img.naturalHeight
    if (file.size <= MAX_DIRECT_BYTES && Math.max(width, height) <= MAX_DIMENSION) {
      return { file, width, height }
    }

    const keepAlpha = file.type !== 'image/jpeg' && hasTransparency(img)
    const type = keepAlpha ? 'image/png' : 'image/jpeg'
    let out = await encode(img, MAX_DIMENSION, type)
    // Un PNG con transparencia puede seguir pesando mucho: se reduce un poco más
    for (const dim of [2600, 2000]) {
      if (out.blob.size <= MAX_UPLOAD_BYTES) break
      out = await encode(img, dim, type)
    }
    const name = `${file.name.replace(/\.[^.]+$/, '') || 'imagen'}.${keepAlpha ? 'png' : 'jpg'}`
    return {
      file: new File([out.blob], name, { type }),
      width: out.width,
      height: out.height,
    }
  } finally {
    URL.revokeObjectURL(img.src)
  }
}
