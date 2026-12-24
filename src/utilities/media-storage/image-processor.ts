import sharp from 'sharp'

export type MediaImageOutputFormat = 'jpeg' | 'png' | 'webp' | 'avif'
export type MediaWatermarkPosition =
  | 'top-left' | 'top-center' | 'top-right'
  | 'middle-left' | 'center' | 'middle-right'
  | 'bottom-left' | 'bottom-center' | 'bottom-right'

type WatermarkBaseConfig = {
  position: MediaWatermarkPosition
  opacity?: number
  padding?: number
  placement?: 'single' | 'repeat-text' | 'repeat-image'
  angle?: number
  repeatGap?: number
}

export type MediaTextWatermarkConfig = WatermarkBaseConfig & {
  type: 'text'
  text: string
  color?: string
  fontSize?: number
  fontWeight?: 400 | 500 | 600 | 700 | 800
}

export type MediaImageWatermarkConfig = WatermarkBaseConfig & {
  type: 'image'
  buffer: Buffer
  widthPercent?: number
}

export type MediaWatermarkConfig = MediaTextWatermarkConfig | MediaImageWatermarkConfig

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

const supportedInputFormats = new Set<MediaImageOutputFormat>(['jpeg', 'png', 'webp', 'avif'])
/**
 * Sharp 0.34.x identifies AVIF as HEIF with the AV1 compression codec.
 * HEIC also uses the HEIF container, but its HEVC codec remains unsupported.
 */
function getSupportedInputFormat(metadata: {
  format?: string
  compression?: string
}): MediaImageOutputFormat | undefined {
  if (metadata.format === 'heif') {
    return metadata.compression === 'av1' ? 'avif' : undefined
  }

  return metadata.format && supportedInputFormats.has(metadata.format as MediaImageOutputFormat)
    ? metadata.format as MediaImageOutputFormat
    : undefined
}

const watermarkPositions = new Set<MediaWatermarkPosition>([
  'top-left', 'top-center', 'top-right',
  'middle-left', 'center', 'middle-right',
  'bottom-left', 'bottom-center', 'bottom-right',
])

const MIN_WATERMARK_SCALE = 0.15
const MAX_WATERMARK_SCALE = 1
const REFERENCE_IMAGE_DIMENSION = 1000

type WatermarkMetrics = {
  scale: number
  referenceDimension: number
  padding: number
  repeatGap: number
}

/**
 * Builds every public variant independently from the immutable original.
 * Optional watermarking is applied once to each generated variant, never to
 * the original or to another already-processed variant.
 */
export async function processMediaImageVariants(
  original: Buffer,
  variants: MediaImageVariantConfig[],
  watermark?: MediaWatermarkConfig,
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

  const inputFormat = getSupportedInputFormat(metadata)
  if (!inputFormat) {
    throw new Error(`Unsupported media image format: ${metadata.format ?? 'unknown'}`)
  }
  if ((metadata.pages ?? 1) > 1) {
    throw new Error('Animated images are not processed by the static image pipeline')
  }
  if (watermark) await validateWatermark(watermark)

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

  return Promise.all(variants.map(async (variant) => {
    const format = variant.format ?? inputFormat
    const resized = sharp(original, {
      failOn: 'error',
      limitInputPixels: 100_000_000,
    })

    if (variant.width || variant.height) {
      resized.resize({
        ...(variant.width ? { width: variant.width } : {}),
        ...(variant.height ? { height: variant.height } : {}),
        fit: variant.fit ?? 'inside',
        ...(variant.position ? { position: variant.position } : {}),
        withoutEnlargement: true,
      })
    }

    const { data: resizedBuffer, info } = await resized.toBuffer({ resolveWithObject: true })
    const output = sharp(resizedBuffer)

    if (watermark) {
      const overlay = await createWatermarkSvg(watermark, info.width, info.height)
      output.composite([{ input: Buffer.from(overlay), top: 0, left: 0 }])
    }

    if (format === 'jpeg') {
      output.jpeg({ quality: variant.quality ?? 82, mozjpeg: true })
    } else if (format === 'png') {
      output.png({ compressionLevel: 9, adaptiveFiltering: true })
    } else if (format === 'webp') {
      output.webp({ quality: variant.quality ?? 82 })
    } else {
      output.avif({ quality: variant.quality ?? 55 })
    }

    const { data, info: outputInfo } = await output.toBuffer({ resolveWithObject: true })
    return {
      name: variant.name,
      buffer: data,
      format,
      width: outputInfo.width,
      height: outputInfo.height,
      size: outputInfo.size,
    }
  }))
}

async function validateWatermark(watermark: MediaWatermarkConfig): Promise<void> {
  if (!watermarkPositions.has(watermark.position)) {
    throw new Error('Invalid watermark position')
  }
  const opacity = watermark.opacity ?? 0.65
  const padding = watermark.padding ?? 16
  if (!Number.isFinite(opacity) || opacity < 0.05 || opacity > 1) {
    throw new Error('Watermark opacity must be between 0.05 and 1')
  }
  if (!Number.isSafeInteger(padding) || padding < 0 || padding > 500) {
    throw new Error('Watermark padding must be an integer between 0 and 500')
  }
  const repeatGap = watermark.repeatGap ?? 16
  if (!Number.isSafeInteger(repeatGap) || repeatGap < 0 || repeatGap > 500) {
    throw new Error('Watermark repeat gap must be an integer between 0 and 500')
  }
  if (
    watermark.placement !== undefined &&
    !['single', 'repeat-text', 'repeat-image'].includes(watermark.placement)
  ) {
    throw new Error('Invalid watermark placement')
  }
  const angle = watermark.angle ?? -45
  if (!Number.isFinite(angle) || angle < -90 || angle > 90) {
    throw new Error('Watermark angle must be between -90 and 90 degrees')
  }

  if (watermark.type === 'text') {
    if (typeof watermark.text !== 'string' || watermark.text.trim().length === 0 || watermark.text.length > 200) {
      throw new Error('Text watermark must contain between 1 and 200 characters')
    }
    if (watermark.color !== undefined && !/^#[0-9a-fA-F]{6}$/.test(watermark.color)) {
      throw new Error('Text watermark color must be a six-digit hex color')
    }
    const fontSize = watermark.fontSize ?? 32
    if (!Number.isSafeInteger(fontSize) || fontSize < 8 || fontSize > 256) {
      throw new Error('Text watermark font size must be between 8 and 256')
    }
    if (watermark.fontWeight !== undefined && ![400, 500, 600, 700, 800].includes(watermark.fontWeight)) {
      throw new Error('Invalid text watermark font weight')
    }
    return
  }

  if (!Buffer.isBuffer(watermark.buffer) || watermark.buffer.length === 0) {
    throw new Error('Image watermark requires a non-empty image buffer')
  }
  const imageMetadata = await sharp(watermark.buffer, { failOn: 'error', limitInputPixels: 25_000_000 }).metadata()
  if (!imageMetadata.format || !['png', 'jpeg', 'webp'].includes(imageMetadata.format)) {
    throw new Error('Image watermark must be PNG, JPEG or WebP')
  }
  const widthPercent = watermark.widthPercent ?? 18
  if (!Number.isFinite(widthPercent) || widthPercent < 2 || widthPercent > 50) {
    throw new Error('Image watermark width must be between 2 and 50 percent')
  }
}

async function createWatermarkSvg(
  watermark: MediaWatermarkConfig,
  width: number,
  height: number,
): Promise<string> {
  const opacity = watermark.opacity ?? 0.65
  const metrics = getWatermarkMetrics(watermark, width, height)
  const placement = watermark.placement ?? 'single'
  const isRepeated = placement === 'repeat-text' || placement === 'repeat-image'
  const repeatText = placement === 'repeat-text'
  const repeatImage = placement === 'repeat-image'

  if (repeatText && watermark.type !== 'text') {
    throw new Error('Repeated text placement requires a text watermark')
  }
  if (repeatImage && watermark.type !== 'image') {
    throw new Error('Repeated image placement requires an image watermark')
  }

  if (isRepeated) {
    return createRepeatedWatermarkSvg(watermark, width, height, metrics)
  }

  const padding = metrics.padding
  const horizontal = watermark.position.endsWith('left')
    ? 'start'
    : watermark.position.endsWith('right') ? 'end' : 'middle'
  const vertical = watermark.position.startsWith('top')
    ? 'start'
    : watermark.position.startsWith('bottom') ? 'end' : 'middle'
  const x = horizontal === 'start' ? padding : horizontal === 'end' ? width - padding : width / 2
  const y = vertical === 'start' ? padding : vertical === 'end' ? height - padding : height / 2
  const anchor = horizontal === 'start' ? 'start' : horizontal === 'end' ? 'end' : 'middle'
  const baseline = vertical === 'start' ? 'hanging' : vertical === 'end' ? 'text-after-edge' : 'middle'

  let element: string
  if (watermark.type === 'text') {
    const fontSize = getTextFontSize(watermark, metrics)
    element = `<text x="${x}" y="${y}" text-anchor="${anchor}" dominant-baseline="${baseline}" font-family="Arial, sans-serif" font-size="${fontSize}" font-weight="${watermark.fontWeight ?? 700}" fill="${watermark.color ?? '#ffffff'}" stroke="#000000" stroke-opacity="0.22" stroke-width="1">${escapeXml(watermark.text)}</text>`
  } else {
    const imageMetadata = await sharp(watermark.buffer).metadata()
    const aspectRatio = (imageMetadata.height ?? 1) / (imageMetadata.width ?? 1)
    const desiredWidth = width * (watermark.widthPercent ?? 18) / 100 * metrics.scale
    const availableWidth = Math.max(1, width - padding * 2)
    const availableHeight = Math.max(1, height - padding * 2)
    const targetWidth = Math.max(1, Math.floor(Math.min(
      desiredWidth,
      availableWidth,
      availableHeight / aspectRatio,
      width * 0.25,
      metrics.referenceDimension * 0.75,
    )))
    const targetHeight = Math.max(1, Math.round(targetWidth * aspectRatio))
    const imageX = horizontal === 'start' ? padding : horizontal === 'end' ? width - padding - targetWidth : Math.round((width - targetWidth) / 2)
    const imageY = vertical === 'start' ? padding : vertical === 'end' ? height - padding - targetHeight : Math.round((height - targetHeight) / 2)
    const mime = imageMetadata.format === 'jpeg' ? 'image/jpeg' : `image/${imageMetadata.format}`
    element = `<image href="data:${mime};base64,${watermark.buffer.toString('base64')}" x="${imageX}" y="${imageY}" width="${targetWidth}" height="${targetHeight}" preserveAspectRatio="xMidYMid meet"/>`
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><g opacity="${opacity}">${element}</g></svg>`
}

async function createRepeatedWatermarkSvg(
  watermark: MediaWatermarkConfig,
  width: number,
  height: number,
  metrics: WatermarkMetrics,
): Promise<string> {
  const opacity = watermark.opacity ?? 0.65
  const angle = watermark.angle ?? -45
  let tileWidth: number
  let tileHeight: number
  let tileContent: string

  if (watermark.type === 'text') {
    const fontSize = getTextFontSize(watermark, metrics)
    const estimatedTextWidth = Math.max(
      fontSize,
      watermark.text.length * fontSize * 0.62,
    )
    tileWidth = Math.max(1, Math.ceil(estimatedTextWidth + metrics.repeatGap))
    tileHeight = Math.max(1, Math.ceil(fontSize * 1.35 + metrics.repeatGap))
    tileContent = `<text x="${metrics.repeatGap / 2}" y="${metrics.repeatGap / 2}" font-family="Arial, sans-serif" font-size="${fontSize}" font-weight="${watermark.fontWeight ?? 700}" fill="${watermark.color ?? '#ffffff'}" stroke="#000000" stroke-opacity="0.22" stroke-width="1" dominant-baseline="hanging">${escapeXml(watermark.text)}</text>`
  } else {
    const imageMetadata = await sharp(watermark.buffer).metadata()
    const aspectRatio = (imageMetadata.height ?? 1) / (imageMetadata.width ?? 1)
    const desiredWidth = width * (watermark.widthPercent ?? 18) / 100 * metrics.scale
    const targetWidth = Math.max(1, Math.floor(Math.min(
      desiredWidth,
      metrics.referenceDimension * 0.08,
    )))
    const targetHeight = Math.max(1, Math.round(targetWidth * aspectRatio))
    tileWidth = Math.max(1, Math.ceil(targetWidth + metrics.repeatGap))
    tileHeight = Math.max(1, Math.ceil(targetHeight + metrics.repeatGap))
    const mime = imageMetadata.format === 'jpeg' ? 'image/jpeg' : `image/${imageMetadata.format}`
    tileContent = `<image href="data:${mime};base64,${watermark.buffer.toString('base64')}" x="${metrics.repeatGap / 2}" y="${metrics.repeatGap / 2}" width="${targetWidth}" height="${targetHeight}" preserveAspectRatio="xMidYMid meet"/>`
  }

  const period = Math.max(
    tileWidth,
    tileHeight,
    metrics.referenceDimension * 0.25,
  )
  const patternWidth = Math.ceil(period)
  const patternHeight = Math.ceil(period)
  const patternTransform = `rotate(${angle} ${patternWidth / 2} ${patternHeight / 2})`

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><pattern id="watermark-pattern" width="${patternWidth}" height="${patternHeight}" patternUnits="userSpaceOnUse" patternTransform="${patternTransform}">${tileContent}</pattern></defs><g opacity="${opacity}"><rect width="${width}" height="${height}" fill="url(#watermark-pattern)"/></g></svg>`
}

function getWatermarkMetrics(
  watermark: MediaWatermarkConfig,
  width: number,
  height: number,
): WatermarkMetrics {
  const referenceDimension = Math.min(width, height)
  const scale = clamp(
    Math.sqrt(referenceDimension / REFERENCE_IMAGE_DIMENSION),
    MIN_WATERMARK_SCALE,
    MAX_WATERMARK_SCALE,
  )
  const spacingLimit = referenceDimension * 0.08

  return {
    scale,
    referenceDimension,
    padding: Math.min(watermark.padding ?? 16, spacingLimit) * scale,
    repeatGap: Math.min(watermark.repeatGap ?? 16, spacingLimit) * scale,
  }
}

function getTextFontSize(
  watermark: Extract<MediaWatermarkConfig, { type: 'text' }>,
  metrics: WatermarkMetrics,
): number {
  const maxFontSize = metrics.referenceDimension * 0.12
  return Math.max(1, Math.min(
    (watermark.fontSize ?? 32) * metrics.scale,
    maxFontSize,
  ))
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value))
}

function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&apos;',
  })[character] ?? character)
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
