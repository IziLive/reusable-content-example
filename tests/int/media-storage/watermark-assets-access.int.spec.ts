// @vitest-environment node

import path from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  useWatermarkAssetMainUrl,
  WatermarkAssets,
} from '../../../src/collections/WatermarkAssets'

describe('WatermarkAssets file access configuration', () => {
  it('denies anonymous reads and allows authenticated reads', () => {
    const readAccess = WatermarkAssets.access?.read

    expect(readAccess).toBeTypeOf('function')
    if (typeof readAccess !== 'function') {
      throw new Error('WatermarkAssets must define a read access function')
    }

    expect(readAccess({ req: { user: null } } as never)).toBe(false)
    expect(readAccess({ req: { user: { id: 'user-1' } } } as never)).toBe(true)
  })

  it('stores watermark files outside the public directory', () => {
    const upload = WatermarkAssets.upload
    expect(upload).toBeDefined()
    if (!upload || typeof upload === 'boolean') {
      throw new Error('WatermarkAssets upload configuration is required')
    }

    const staticDir = path.resolve(upload.staticDir as string)
    expect(staticDir.split(path.sep)).not.toContain('public')
    expect(staticDir.endsWith(path.join('watermarks', 'images'))).toBe(true)
    expect(upload.mimeTypes).toEqual(['image/png', 'image/jpeg', 'image/webp'])
    expect(upload.crop).toBe(false)
    expect(upload.focalPoint).toBe(false)
    expect(WatermarkAssets.admin?.components?.edit?.Upload)
      .toBe('@/components/WatermarkAssetsUpload')
  })

  it('uses the authenticated main URL for the Crop editor original URL', () => {
    const doc = {
      url: '/api/watermark-assets/file/100x205.png',
      original: {
        url: '/api/watermark-assets/file/100x205.png?original=true',
      },
    }

    expect(useWatermarkAssetMainUrl({ doc })).toBe(doc)
    expect(doc.original.url).toBe('/api/watermark-assets/file/100x205.png')
    expect(WatermarkAssets.hooks?.afterRead).toContain(useWatermarkAssetMainUrl)
  })
})
