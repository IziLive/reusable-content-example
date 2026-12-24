// @vitest-environment node

import sharp from 'sharp'
import { describe, expect, it } from 'vitest'

import {
  getUtcMediaDatePath,
  processMediaImageVariants,
} from '../../../src/utilities/media-storage/image-processor'

describe('Media image processing pipeline', () => {
  it('creates independent resized variants from the original buffer', async () => {
    const original = await sharp({
      create: {
        width: 1200,
        height: 800,
        channels: 3,
        background: { r: 220, g: 40, b: 30 },
      },
    }).jpeg().toBuffer()
    const originalSnapshot = Uint8Array.from(original)

    const variants = await processMediaImageVariants(original, [
      { name: 'small', width: 300, format: 'webp', quality: 80 },
      { name: 'og', width: 600, height: 315, fit: 'cover', format: 'jpeg', quality: 85 },
    ])

    expect(variants).toHaveLength(2)
    expect(variants[0]).toMatchObject({ name: 'small', format: 'webp', width: 300, height: 200 })
    expect(variants[1]).toMatchObject({ name: 'og', format: 'jpeg', width: 600, height: 315 })
    expect((await sharp(variants[0].buffer).metadata()).format).toBe('webp')
    expect(Array.from(original)).toEqual(Array.from(originalSnapshot))
  })

  it('applies a text watermark to the public variant without modifying the original', async () => {
    const original = await sharp({
      create: {
        width: 400,
        height: 300,
        channels: 3,
        background: { r: 120, g: 120, b: 120 },
      },
    }).png().toBuffer()
    const originalSnapshot = Uint8Array.from(original)
    const [plain] = await processMediaImageVariants(original, [
      { name: 'small', width: 400, format: 'png' },
    ])
    const [marked] = await processMediaImageVariants(original, [
      { name: 'small', width: 400, format: 'png' },
    ], {
      type: 'text',
      text: 'iziLive',
      position: 'bottom-right',
      opacity: 0.7,
      padding: 12,
      color: '#ffffff',
      fontSize: 28,
    })

    expect(marked.width).toBe(400)
    expect(marked.height).toBe(300)
    expect(Array.from(marked.buffer)).not.toEqual(Array.from(plain.buffer))
    expect(Array.from(original)).toEqual(Array.from(originalSnapshot))
  })

  it('supports an uploaded image watermark and validates its configuration', async () => {
    const original = await sharp({
      create: {
        width: 320,
        height: 240,
        channels: 3,
        background: { r: 80, g: 80, b: 80 },
      },
    }).png().toBuffer()
    const watermark = await sharp({
      create: {
        width: 80,
        height: 30,
        channels: 4,
        background: { r: 255, g: 255, b: 255, alpha: 0.8 },
      },
    }).png().toBuffer()

    const [marked] = await processMediaImageVariants(original, [
      { name: 'medium', width: 320, format: 'webp' },
    ], {
      type: 'image',
      buffer: watermark,
      position: 'top-left',
      widthPercent: 20,
      opacity: 0.5,
    })

    expect(marked.format).toBe('webp')
    expect(marked.width).toBe(320)
    expect(marked.height).toBe(240)

    await expect(processMediaImageVariants(original, [
      { name: 'medium', width: 320 },
    ], {
      type: 'text',
      text: '<script>alert(1)</script>',
      position: 'center',
      opacity: 1.5,
    })).rejects.toThrow('Watermark opacity')
  })

  it('scales a single text watermark relative to each image size', async () => {
    const original = await makeOriginal()
    const originalSnapshot = Uint8Array.from(original)
    const variants = await processMediaImageVariants(original, [
      { name: 'tiny', width: 50, format: 'png' },
      { name: 'small', width: 100, format: 'png' },
      { name: 'medium', width: 300, format: 'png' },
      { name: 'large', width: 1000, format: 'png' },
    ], {
      type: 'text',
      text: 'iziLive',
      position: 'bottom-right',
      opacity: 1,
      padding: 16,
      color: '#ffffff',
      fontSize: 32,
    })

    const coverage = await Promise.all(variants.map(({ buffer }) => countBrightPixels(buffer)))
    const bounds = await Promise.all(variants.map(({ buffer }) => getBrightBounds(buffer)))
    expect(coverage[0]).toBeLessThan(coverage[1])
    expect(coverage[1]).toBeLessThan(coverage[2])
    expect(coverage[2]).toBeLessThan(coverage[3])
    expect(coverage[0] / (50 * 33)).toBeLessThan(0.12)
    expect(100 - bounds[1]!.maxX).toBeLessThan(4)
    expect(1000 - bounds[3]!.maxX).toBeGreaterThan(10)
    expect(Array.from(original)).toEqual(Array.from(originalSnapshot))
  })

  it('scales a single image watermark relative to each image size', async () => {
    const original = await makeOriginal()
    const watermark = await makeWhiteLogo()
    const variants = await processMediaImageVariants(original, [
      { name: 'tiny', width: 50, format: 'png' },
      { name: 'small', width: 100, format: 'png' },
      { name: 'medium', width: 300, format: 'png' },
      { name: 'large', width: 1000, format: 'png' },
    ], {
      type: 'image',
      buffer: watermark,
      position: 'bottom-right',
      opacity: 1,
      padding: 16,
      widthPercent: 18,
    })

    const coverage = await Promise.all(variants.map(({ buffer }) => countBrightPixels(buffer)))
    expect(coverage[0]).toBeLessThan(coverage[1])
    expect(coverage[1]).toBeLessThan(coverage[2])
    expect(coverage[2]).toBeLessThan(coverage[3])
    expect(coverage[0]).toBeLessThanOrEqual(2)
    expect(coverage[3]).toBeLessThanOrEqual(13000)
  })

  it('scales repeated text and image watermarks for miniatures and large images', async () => {
    const original = await makeOriginal()
    const watermark = await makeWhiteLogo()
    const textVariants = await processMediaImageVariants(original, [
      { name: 'tiny', width: 50, format: 'png' },
      { name: 'small', width: 100, format: 'png' },
      { name: 'medium', width: 300, format: 'png' },
      { name: 'large', width: 1000, format: 'png' },
    ], {
      type: 'text',
      text: 'iziLive',
      position: 'center',
      placement: 'repeat-text',
      angle: -45,
      repeatGap: 16,
      opacity: 1,
      padding: 16,
      color: '#ffffff',
      fontSize: 32,
    })
    const imageVariants = await processMediaImageVariants(original, [
      { name: 'tiny', width: 50, format: 'png' },
      { name: 'small', width: 100, format: 'png' },
      { name: 'medium', width: 300, format: 'png' },
      { name: 'large', width: 1000, format: 'png' },
    ], {
      type: 'image',
      buffer: watermark,
      position: 'center',
      placement: 'repeat-image',
      angle: -45,
      repeatGap: 16,
      opacity: 1,
      padding: 16,
      widthPercent: 18,
    })

    const textCoverage = await Promise.all(textVariants.map(({ buffer }) => countBrightPixels(buffer)))
    const imageCoverage = await Promise.all(imageVariants.map(({ buffer }) => countBrightPixels(buffer)))

    for (const coverage of [textCoverage, imageCoverage]) {
      expect(coverage[0]).toBeLessThan(coverage[1])
      expect(coverage[1]).toBeLessThan(coverage[2])
      expect(coverage[2]).toBeLessThan(coverage[3])
      expect(coverage[0] / (50 * 33)).toBeLessThan(0.25)
    }
  })

  it('accepts AVIF identified by Sharp as HEIF with the AV1 codec', async () => {
    const avif = await sharp({
      create: {
        width: 64,
        height: 48,
        channels: 3,
        background: { r: 40, g: 120, b: 200 },
      },
    }).avif().toBuffer()
    const inputMetadata = await sharp(avif).metadata()

    expect(inputMetadata.format).toBe('heif')
    expect(inputMetadata.compression).toBe('av1')

    const variants = await processMediaImageVariants(avif, [
      { name: 'default', width: 32 },
      { name: 'png', width: 24, format: 'png' },
    ])

    expect(variants[0]).toMatchObject({ name: 'default', format: 'avif', width: 32 })
    expect(variants[1]).toMatchObject({ name: 'png', format: 'png', width: 24 })
    expect((await sharp(variants[0]!.buffer).metadata()).compression).toBe('av1')
    expect((await sharp(variants[1]!.buffer).metadata()).format).toBe('png')
  })

  it('rejects animated and unsupported inputs instead of silently flattening them', async () => {
    const gif = await sharp({
      create: {
        width: 8,
        height: 8,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 1 },
      },
    }).gif().toBuffer()

    await expect(
      processMediaImageVariants(gif, [{ name: 'small', width: 4 }]),
    ).rejects.toThrow('Unsupported media image format: gif')
  })

  it('validates variant names, dimensions and quality', async () => {
    const original = await sharp({
      create: {
        width: 20,
        height: 20,
        channels: 3,
        background: { r: 1, g: 2, b: 3 },
      },
    }).png().toBuffer()

    await expect(
      processMediaImageVariants(original, [{ name: '../unsafe', width: 10 }]),
    ).rejects.toThrow('unique safe identifiers')
    await expect(
      processMediaImageVariants(original, [{ name: 'small', width: 0 }]),
    ).rejects.toThrow('Invalid dimensions')
    await expect(
      processMediaImageVariants(original, [{ name: 'small', width: 10, quality: 101 }]),
    ).rejects.toThrow('Invalid quality')
  })

  it('builds year/month paths using UTC, not the server local timezone', () => {
    expect(getUtcMediaDatePath(new Date('2026-12-31T23:30:00.000Z'))).toBe('2026/12')
    expect(getUtcMediaDatePath(new Date('2027-01-01T00:30:00.000Z'))).toBe('2027/01')
  })
})

async function makeOriginal(): Promise<Buffer> {
  return sharp({
    create: {
      width: 1200,
      height: 800,
      channels: 3,
      background: { r: 120, g: 120, b: 120 },
    },
  }).png().toBuffer()
}

async function makeWhiteLogo(): Promise<Buffer> {
  return sharp({
    create: {
      width: 80,
      height: 30,
      channels: 4,
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    },
  }).png().toBuffer()
}

async function countBrightPixels(buffer: Buffer): Promise<number> {
  const { data, info } = await sharp(buffer)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  let count = 0

  for (let index = 0; index < data.length; index += info.channels) {
    if (
      data[index]! > 180 &&
      data[index + 1]! > 180 &&
      data[index + 2]! > 180
    ) {
      count += 1
    }
  }

  return count
}

async function getBrightBounds(buffer: Buffer): Promise<{
  minX: number
  maxX: number
  minY: number
  maxY: number
}> {
  const { data, info } = await sharp(buffer)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  let minX = info.width
  let maxX = -1
  let minY = info.height
  let maxY = -1

  for (let index = 0; index < data.length; index += info.channels) {
    if (
      data[index]! > 180 &&
      data[index + 1]! > 180 &&
      data[index + 2]! > 180
    ) {
      const pixelIndex = index / info.channels
      const x = pixelIndex % info.width
      const y = Math.floor(pixelIndex / info.width)
      minX = Math.min(minX, x)
      maxX = Math.max(maxX, x)
      minY = Math.min(minY, y)
      maxY = Math.max(maxY, y)
    }
  }

  return { minX, maxX, minY, maxY }
}
