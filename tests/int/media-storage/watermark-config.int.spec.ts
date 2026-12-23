// @vitest-environment node

import { describe, expect, it } from 'vitest'

import { resolveMediaWatermarkConfig } from '../../../src/utilities/media-storage/watermark-config'

describe('media watermark policy resolution', () => {
  const textSettings = {
    enabled: true,
    type: 'text' as const,
    text: 'iziLive',
    position: 'top-left' as const,
    opacity: 0.8,
    padding: 20,
    textColor: '#112233',
    fontSize: 24,
    fontWeight: '600',
  }

  it('does not apply the global watermark when it is disabled', () => {
    expect(resolveMediaWatermarkConfig({
      mode: 'inherit',
      settings: { ...textSettings, enabled: false },
    })).toBeUndefined()
  })

  it('maps global text settings into the image processor configuration', () => {
    expect(resolveMediaWatermarkConfig({
      mode: 'inherit',
      settings: textSettings,
    })).toEqual({
      type: 'text',
      text: 'iziLive',
      position: 'top-left',
      opacity: 0.8,
      padding: 20,
      color: '#112233',
      fontSize: 24,
      fontWeight: 600,
    })
  })

  it('allows an explicit apply override when the global switch is disabled', () => {
    expect(resolveMediaWatermarkConfig({
      mode: 'apply',
      settings: { ...textSettings, enabled: false },
    })).toMatchObject({ type: 'text', text: 'iziLive' })
  })

  it('always honors an explicit disable override', () => {
    expect(resolveMediaWatermarkConfig({
      mode: 'disable',
      settings: textSettings,
    })).toBeUndefined()
  })

  it('requires an image buffer for an image watermark', () => {
    expect(() => resolveMediaWatermarkConfig({
      mode: 'apply',
      settings: { enabled: false, type: 'image' },
    })).toThrow('authorized watermark image buffer')
    const buffer = Buffer.from('private-watermark')
    expect(resolveMediaWatermarkConfig({
      mode: 'apply',
      settings: { enabled: false, type: 'image', imageWidthPercent: 22 },
      imageBuffer: buffer,
    })).toEqual({
      type: 'image',
      buffer,
      position: 'bottom-right',
      opacity: 0.65,
      padding: 16,
      widthPercent: 22,
    })
  })

  it('rejects invalid policy and incomplete text settings', () => {
    expect(() => resolveMediaWatermarkConfig({
      mode: 'invalid' as never,
      settings: textSettings,
    })).toThrow('Invalid media watermark mode')
    expect(() => resolveMediaWatermarkConfig({
      mode: 'apply',
      settings: { enabled: false, type: 'text' },
    })).toThrow('Watermark text is required')
  })
})
