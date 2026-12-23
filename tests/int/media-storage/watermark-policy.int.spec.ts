// @vitest-environment node

import { describe, expect, it, vi } from 'vitest'

import { resolveMediaWatermarkForRequest } from '../../../src/utilities/media-storage/watermark-policy'

describe('request-aware media watermark policy', () => {
  function createRequest() {
    const findByID = vi.fn().mockResolvedValue({
      filename: 'logo.png',
      mimeType: 'image/png',
      filesize: 4,
      prefix: '',
      _objectKey: 'object-key',
    })
    return {
      req: {
        user: { id: 'editor-1' },
        payload: { findByID },
      } as never,
      findByID,
    }
  }

  it('does not load a private asset when the inherited global policy is disabled', async () => {
    const { req, findByID } = createRequest()
    const result = await resolveMediaWatermarkForRequest({
      req,
      settings: { enabled: false, type: 'image', image: 'logo-1' },
      store: { readFile: vi.fn() } as never,
    })
    expect(result).toBeUndefined()
    expect(findByID).not.toHaveBeenCalled()
  })

  it('does not load a private asset when the Media record explicitly disables watermarking', async () => {
    const { req, findByID } = createRequest()
    const result = await resolveMediaWatermarkForRequest({
      req,
      mode: 'disable',
      settings: { enabled: true, type: 'image', image: 'logo-1' },
      store: { readFile: vi.fn() } as never,
    })
    expect(result).toBeUndefined()
    expect(findByID).not.toHaveBeenCalled()
  })

  it('loads the selected private asset by relationship ID and resolves image settings', async () => {
    const { req, findByID } = createRequest()
    const readFile = vi.fn().mockResolvedValue(Buffer.from('logo-bytes'))
    const result = await resolveMediaWatermarkForRequest({
      req,
      mode: 'apply',
      settings: {
        enabled: false,
        type: 'image',
        image: { id: 'logo-1' },
        position: 'top-left',
        opacity: 0.5,
        padding: 12,
        imageWidthPercent: 20,
      },
      store: { readFile } as never,
    })

    expect(findByID).toHaveBeenCalledWith(expect.objectContaining({
      collection: 'watermark-assets',
      id: 'logo-1',
      overrideAccess: false,
    }))
    expect(readFile).toHaveBeenCalledWith('watermarks/images/object-key/logo.png')
    expect(result).toEqual({
      type: 'image',
      buffer: Buffer.from('logo-bytes'),
      position: 'top-left',
      opacity: 0.5,
      padding: 12,
      widthPercent: 20,
    })
  })

  it('rejects image watermark settings without a selected asset', async () => {
    const { req, findByID } = createRequest()
    await expect(resolveMediaWatermarkForRequest({
      req,
      mode: 'apply',
      settings: { enabled: false, type: 'image' },
      store: { readFile: vi.fn() } as never,
    })).rejects.toThrow('asset must be selected')
    expect(findByID).not.toHaveBeenCalled()
  })

  it('resolves text watermarks without querying private assets', async () => {
    const { req, findByID } = createRequest()
    const result = await resolveMediaWatermarkForRequest({
      req,
      mode: 'apply',
      settings: { enabled: false, type: 'text', text: 'iziLive' },
    })
    expect(result).toMatchObject({ type: 'text', text: 'iziLive' })
    expect(findByID).not.toHaveBeenCalled()
  })
})
