// @vitest-environment node

import { describe, expect, it, vi } from 'vitest'

import { createPayloadMediaWatermarkResolver } from '../../../src/utilities/media-storage/payload-watermark-resolver'

function makeRequest() {
  return {} as never
}

describe('request-scoped Payload watermark resolver', () => {
  it('loads global settings and a private image asset once per request', async () => {
    const loadSettings = vi.fn().mockResolvedValue({
      enabled: true,
      type: 'image',
      image: { id: 'logo-1' },
      position: 'bottom-right',
      opacity: 0.6,
    })
    const loadImageAsset = vi.fn().mockResolvedValue(Buffer.from('private-logo'))
    const resolve = createPayloadMediaWatermarkResolver({ loadSettings, loadImageAsset })
    const req = makeRequest()

    const first = await resolve({ collectionSlug: 'media', doc: { watermarkMode: 'inherit' }, req })
    const second = await resolve({ collectionSlug: 'media', doc: { watermarkMode: 'apply' }, req })

    expect(first?.type).toBe('image')
    expect(second?.type).toBe('image')
    if (first?.type !== 'image' || second?.type !== 'image') throw new Error('Expected image watermark')
    expect(first.buffer).toEqual(Buffer.from('private-logo'))
    expect(second.buffer).toBe(first.buffer)
    expect(loadSettings).toHaveBeenCalledOnce()
    expect(loadImageAsset).toHaveBeenCalledOnce()
  })

  it('does not read settings for an individually disabled Media record', async () => {
    const loadSettings = vi.fn()
    const loadImageAsset = vi.fn()
    const resolve = createPayloadMediaWatermarkResolver({ loadSettings, loadImageAsset })

    const result = await resolve({
      collectionSlug: 'media',
      doc: { watermarkMode: 'disable' },
      req: makeRequest(),
    })

    expect(result).toBeUndefined()
    expect(loadSettings).not.toHaveBeenCalled()
    expect(loadImageAsset).not.toHaveBeenCalled()
  })

  it('does not load a logo when the inherited global policy is disabled', async () => {
    const loadSettings = vi.fn().mockResolvedValue({ enabled: false, type: 'image', image: { id: 'logo-1' } })
    const loadImageAsset = vi.fn()
    const resolve = createPayloadMediaWatermarkResolver({ loadSettings, loadImageAsset })

    const result = await resolve({
      collectionSlug: 'media',
      doc: { watermarkMode: 'inherit' },
      req: makeRequest(),
    })

    expect(result).toBeUndefined()
    expect(loadSettings).toHaveBeenCalledOnce()
    expect(loadImageAsset).not.toHaveBeenCalled()
  })

  it('does not share cached settings or image bytes between requests', async () => {
    const loadSettings = vi.fn().mockResolvedValue({
      enabled: true,
      type: 'image',
      image: { id: 'logo-1' },
    })
    const loadImageAsset = vi.fn()
      .mockResolvedValueOnce(Buffer.from('request-one'))
      .mockResolvedValueOnce(Buffer.from('request-two'))
    const resolve = createPayloadMediaWatermarkResolver({ loadSettings, loadImageAsset })

    const first = await resolve({
      collectionSlug: 'media',
      doc: { watermarkMode: 'inherit' },
      req: makeRequest(),
    })
    const second = await resolve({
      collectionSlug: 'media',
      doc: { watermarkMode: 'inherit' },
      req: makeRequest(),
    })

    if (first?.type !== 'image' || second?.type !== 'image') throw new Error('Expected image watermark')
    expect(first.buffer).toEqual(Buffer.from('request-one'))
    expect(second.buffer).toEqual(Buffer.from('request-two'))
    expect(loadSettings).toHaveBeenCalledTimes(2)
    expect(loadImageAsset).toHaveBeenCalledTimes(2)
  })
})
