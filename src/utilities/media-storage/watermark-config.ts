import type { MediaWatermarkConfig, MediaWatermarkPosition } from './image-processor'

export type MediaWatermarkMode = 'inherit' | 'apply' | 'disable'

export type MediaWatermarkSettings = {
  enabled?: boolean | null
  type?: 'text' | 'image' | null
  position?: MediaWatermarkPosition | null
  opacity?: number | null
  padding?: number | null
  text?: string | null
  textColor?: string | null
  fontSize?: number | null
  fontWeight?: string | null
  imageWidthPercent?: number | null
}

export type ResolveMediaWatermarkConfigOptions = {
  mode?: MediaWatermarkMode | null
  settings?: MediaWatermarkSettings | null
  imageBuffer?: Buffer
}

/**
 * Resolves the global watermark policy and a Media record's override into
 * the processor configuration. "apply" intentionally overrides a disabled
 * global switch; "disable" always wins. Image assets must be loaded by the
 * caller through an authorized server-side path.
 */
export function resolveMediaWatermarkConfig(
  options: ResolveMediaWatermarkConfigOptions,
): MediaWatermarkConfig | undefined {
  const mode = options.mode ?? 'inherit'
  if (mode !== 'inherit' && mode !== 'apply' && mode !== 'disable') {
    throw new Error('Invalid media watermark mode')
  }
  if (mode === 'disable') return undefined

  const settings = options.settings ?? {}
  if (mode === 'inherit' && settings.enabled !== true) return undefined

  const position = settings.position ?? 'bottom-right'
  const opacity = settings.opacity ?? 0.65
  const padding = settings.padding ?? 16

  if (settings.type === 'image') {
    if (!options.imageBuffer || options.imageBuffer.length === 0) {
      throw new Error('An authorized watermark image buffer is required')
    }
    return {
      type: 'image',
      buffer: options.imageBuffer,
      position,
      opacity,
      padding,
      widthPercent: settings.imageWidthPercent ?? 18,
    }
  }

  if (settings.type !== 'text') {
    throw new Error('A valid watermark type is required when watermarking is enabled')
  }
  if (typeof settings.text !== 'string' || settings.text.trim().length === 0) {
    throw new Error('Watermark text is required for a text watermark')
  }

  const fontWeight = Number(settings.fontWeight ?? '700')
  const validFontWeights: number[] = [400, 500, 600, 700, 800]
  if (!validFontWeights.includes(fontWeight)) {
    throw new Error('Invalid watermark text weight')
  }

  return {
    type: 'text',
    text: settings.text,
    position,
    opacity,
    padding,
    color: settings.textColor ?? '#ffffff',
    fontSize: settings.fontSize ?? 32,
    fontWeight: fontWeight as 400 | 500 | 600 | 700 | 800,
  }
}
