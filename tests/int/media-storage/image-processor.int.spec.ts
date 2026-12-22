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
