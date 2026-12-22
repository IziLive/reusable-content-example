// @vitest-environment node

import { describe, expect, it, vi } from 'vitest'

import { createMediaWatermarkTransformer } from '../../../src/utilities/media-storage/media-watermark-transformer'

const transparentPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lWQAAAAASUVORK5CYII=',
  'base64',
)

function makeFile() {
  return new File([Uint8Array.from(transparentPng)], 'source.png', { type: 'image/png' })
}

describe('Payload media watermark upload transformer', () => {
  it('routes only supported image uploads in the Media collection', async () => {
    const transformer = createMediaWatermarkTransformer({
      resolveWatermark: vi.fn().mockResolvedValue(undefined),
    })
    const base = {
      doc: { watermarkMode: 'inherit' },
      originalDoc: { watermarkMode: 'inherit' },
      req: {} as never,
    } as never

    expect(await transformer.canTransform!({
      ...base,
      collectionSlug: 'media',
      mimeType: 'image/png',
      operation: 'upload',
    })).toBe(true)
    expect(await transformer.canTransform!({
      ...base,
      collectionSlug: 'pages',
      mimeType: 'image/png',
      operation: 'upload',
    })).toBe(false)
    expect(await transformer.canTransform!({
      ...base,
      collectionSlug: 'media',
      mimeType: 'image/gif',
      operation: 'upload',
    })).toBe(false)
  })

  it('skips an individually disabled Media record', async () => {
    const transformer = createMediaWatermarkTransformer({
      resolveWatermark: vi.fn(),
    })
    expect(await transformer.canTransform!({
      collectionSlug: 'media',
      doc: { watermarkMode: 'disable' },
      originalDoc: { watermarkMode: 'disable' },
      mimeType: 'image/png',
      operation: 'upload',
      req: {} as never,
    })).toBe(false)
  })

  it('applies the resolved watermark to the file and preserves its name and MIME type', async () => {
    const resolveWatermark = vi.fn().mockResolvedValue({
      type: 'text',
      text: 'iziLive',
      position: 'bottom-right',
      opacity: 0.7,
    })
    const transformer = createMediaWatermarkTransformer({ resolveWatermark })
    const file = makeFile()
    const originalBytes = Array.from(new Uint8Array(await file.arrayBuffer()))

    const result = await transformer.transformFile!({
      collectionSlug: 'media',
      doc: { watermarkMode: 'apply' },
      file,
      options: undefined,
      originalDoc: { watermarkMode: 'apply' },
      originalSource: {} as never,
      req: {} as never,
      source: {} as never,
    })

    expect(result.status).toBe('continue')
    if (result.status !== 'continue' || !result.file) throw new Error('Expected transformed file')
    expect(result.file.name).toBe('source.png')
    expect(result.file.type).toBe('image/png')
    expect(Array.from(new Uint8Array(await result.file.arrayBuffer()))).not.toEqual(originalBytes)
    expect(Array.from(new Uint8Array(await file.arrayBuffer()))).toEqual(originalBytes)
    expect(resolveWatermark).toHaveBeenCalledOnce()
  })

  it('leaves the file untouched when policy resolution returns no watermark', async () => {
    const resolveWatermark = vi.fn().mockResolvedValue(undefined)
    const transformer = createMediaWatermarkTransformer({ resolveWatermark })
    const file = makeFile()

    const result = await transformer.transformFile!({
      collectionSlug: 'media',
      doc: { watermarkMode: 'inherit' },
      file,
      options: undefined,
      originalDoc: { watermarkMode: 'inherit' },
      originalSource: {} as never,
      req: {} as never,
      source: {} as never,
    })

    expect(result).toEqual({ status: 'continue' })
    expect(resolveWatermark).toHaveBeenCalledOnce()
  })

  it('does not process another collection even if called directly', async () => {
    const resolveWatermark = vi.fn()
    const transformer = createMediaWatermarkTransformer({ resolveWatermark })
    const result = await transformer.transformFile!({
      collectionSlug: 'pages',
      doc: {},
      file: makeFile(),
      options: undefined,
      originalDoc: {},
      originalSource: {} as never,
      req: {} as never,
      source: {} as never,
    })

    expect(result).toEqual({ status: 'continue' })
    expect(resolveWatermark).not.toHaveBeenCalled()
  })
})
