// Compresión de imágenes en el cliente ANTES de subirlas.
// Mantiene una copia de buena calidad (máx 1600px) y genera
// una miniatura (480px) para listados: menos datos móviles
// y menos consumo del nivel gratuito de almacenamiento.

export interface ProcessedImage {
  full: Blob
  thumb: Blob
  width: number
  height: number
  originalBytes: number
  warning: string | null
}

const FULL_MAX = 1600
const THUMB_MAX = 480
const FULL_QUALITY = 0.82
const THUMB_QUALITY = 0.72
const MIN_DIMENSION = 500 // por debajo, advertir que la foto es pequeña

export async function processImage(file: File): Promise<ProcessedImage> {
  const bitmap = await createImageBitmap(file)
  const { width, height } = bitmap

  let warning: string | null = null
  if (Math.max(width, height) < MIN_DIMENSION) {
    warning = 'La imagen es pequeña; puede verse borrosa en la tienda.'
  }

  const full = await resizeToBlob(bitmap, FULL_MAX, FULL_QUALITY)
  const thumb = await resizeToBlob(bitmap, THUMB_MAX, THUMB_QUALITY)
  bitmap.close()

  return { full, thumb, width, height, originalBytes: file.size, warning }
}

async function resizeToBlob(
  bitmap: ImageBitmap,
  maxSide: number,
  quality: number,
): Promise<Blob> {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('No se pudo procesar la imagen en este dispositivo')
  ctx.drawImage(bitmap, 0, 0, w, h)

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('No se pudo comprimir la imagen'))),
      'image/webp',
      quality,
    )
  })
}
