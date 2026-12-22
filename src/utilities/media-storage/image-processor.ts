import sharp, { type FormatEnum } from 'sharp'

export type MediaImageOutputFormat = Extract<keyof FormatEnum, 'jpeg' | 'png' | 'webp' | 'avif'>

export type MediaImageVariantConfig = {
  name: string
  width?: number
  height?: number
  fit?: 'cover' | 'contain' | 'fill' | 'inside' | 'outside'
  position?: 'centre' | 'north' | 'northeast' | 'east' | 'southeast' | 'south' | 'southwest' | 'west' | 'northwest' | 'entropy' | 'attention'
  format?: MediaImageOutputFormat
  quality?: number
}

export type ProcessedMediaImageVariant = {
  name: string
  buffer: Buffer
  format: MediaImageOutputFormat
  width: number
  height: number
  size: number
}

const supportedInputFormats = new Set(['jpeg', 'png', 'webp', 'avif'])

/**
 * Builds every public image variant independently from the immutable original.
 * This intentionally does not write files or modify Payload documents: callers
 * can stage the returned buffers through the storage adapter/file-operation flow.
 */
export async function processMediaImageVariants(
  original: Buffer,
  variants: MediaImageVariantConfig[],
): Promise<ProcessedMediaImageVariant[]> {
  if (!Buffer.isBuffer(original) || original.length === 0) {
    throw new Error('A non-empty original image buffer is required')
  }
  if (!Array.isArray(variants) || variants.length === 0) {
    throw new Error('At least one image variant must be configured')
  }

  const metadata = await sharp(original, {
    failOn: 'error',
    limitInputPixels: 100_000_000,
    animated: true,
  }).metadata()

  if (!metadata.format || !supportedInputFormats.has(metadata.format)) {
    throw new Error(`Unsupported media image format: ${metadata.format ?? 'unknown'}`)
  }
  if ((metadata.pages ?? 1) > 1) {
    throw new Error('Animated images are not processed by the static image pipeline')
  }

  const names = new Set<string>()
  for (const variant of variants) {
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(variant.name) || names.has(variant.name)) {
      throw new Error('Image variant names must be unique safe identifiers')
    }
    names.add(variant.name)

    for (const dimension of [variant.width, variant.height]) {
      if (dimension !== undefined && (!Number.isSafeInteger(dimension) || dimension <= 0)) {
        throw new Error(`Invalid dimensions for image variant "${variant.name}"`)
      }
    }
    if (variant.quality !== undefined && (
      !Number.isSafeInteger(variant.quality) || variant.quality < 1 || variant.quality > 100
    )) {
      throw new Error(`Invalid quality for image variant "${variant.name}"`)
    }
  }

  // Each variant starts from original, never from another processed variant.
  return Promise.all(variants.map(async (variant) => {
    const format = variant.format ?? metadata.format as MediaImageOutputFormat
    const pipeline = sharp(original, {
      failOn: 'error',
      limitInputPixels: 100_000_000,
    })

    if (variant.width || variant.height) {
      pipeline.resize({
        ...(variant.width ? { width: variant.width } : {}),
        ...(variant.height ? { height: variant.height } : {}),
        fit: variant.fit ?? 'inside',
        ...(variant.position ? { position: variant.position } : {}),
        withoutEnlargement: true,
      })
    }

    if (format === 'jpeg') {
      pipeline.jpeg({ quality: variant.quality ?? 82, mozjpeg: true })
    } else if (format === 'png') {
      pipeline.png({ compressionLevel: 9, adaptiveFiltering: true })
    } else if (format === 'webp') {
      pipeline.webp({ quality: variant.quality ?? 82 })
    } else {
      pipeline.avif({ quality: variant.quality ?? 55 })
    }

    const { data, info } = await pipeline.toBuffer({ resolveWithObject: true })
    return {
      name: variant.name,
      buffer: data,
      format,
      width: info.width,
      height: info.height,
      size: info.size,
    }
  }))
}

/** Returns the server-side UTC year/month directory for a new upload. */
export function getUtcMediaDatePath(date: Date = new Date()): string {
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) {
    throw new Error('A valid date is required to build a media storage path')
  }

  const year = String(date.getUTCFullYear())
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  return `${year}/${month}`
}
