// @vitest-environment node

import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { WatermarkAssets } from '../../../src/collections/WatermarkAssets'

describe('WatermarkAssets file access configuration', () => {
  it('denies anonymous reads and allows authenticated reads', async () => {
    const readAccess = WatermarkAssets.access?.read

    expect(readAccess).toBeTypeOf('function')
    if (typeof readAccess !== 'function') {
      throw new Error('WatermarkAssets must define a read access function')
    }

    await expect(readAccess({
      req: { user: null },
    } as never)).resolves.toBe(false)

    await expect(readAccess({
      req: { user: { id: 'user-1' } },
    } as never)).resolves.toBe(true)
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
  })
})
