// @vitest-environment node

import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { loadPrivateWatermarkAssetBuffer } from '../../../src/utilities/media-storage/private-watermark-asset'

const temporaryDirectories: string[] = []

async function createFixture() {
  const root = await mkdtemp(path.join(os.tmpdir(), 'private-watermark-'))
  temporaryDirectories.push(root)
  await mkdir(path.join(root, 'watermarks', 'images', 'object-key'), { recursive: true })
  const bytes = Buffer.from('private watermark bytes')
  await writeFile(
    path.join(root, 'watermarks', 'images', 'object-key', 'logo.png'),
    Uint8Array.from(bytes),
  )
  return { root, bytes }
}

function createRequest(asset: Record<string, unknown>, authenticated = true) {
  const findByID = vi.fn().mockResolvedValue(asset)
  return {
    req: {
      user: authenticated ? { id: 'user-1' } : null,
      payload: { findByID },
    } as never,
    findByID,
  }
}

afterEach(async () => {
  vi.unstubAllEnvs()
  await Promise.all(temporaryDirectories.splice(0).map((directory) =>
    rm(directory, { recursive: true, force: true }),
  ))
})

describe('private watermark asset loading', () => {
  it('uses the project storage root in a real upload request context', async () => {
    const { root, bytes } = await createFixture()
    vi.stubEnv('MEDIA_STORAGE_ROOT', root)
    const { req, findByID } = createRequest({
      filename: 'logo.png',
      mimeType: 'image/png',
      filesize: bytes.length,
      prefix: '',
      _objectKey: 'object-key',
    })

    await expect(loadPrivateWatermarkAssetBuffer({
      req,
      id: 'asset-1',
    })).resolves.toEqual(bytes)
    expect(findByID).toHaveBeenCalledWith(expect.objectContaining({
      collection: 'watermark-assets',
      id: 'asset-1',
      overrideAccess: false,
      showHiddenFields: true,
    }))
  })

  it('loads the asset by authorized Payload ID and never accepts a client path', async () => {
    const { root, bytes } = await createFixture()
    const { req, findByID } = createRequest({
      filename: 'logo.png',
      mimeType: 'image/png',
      filesize: bytes.length,
      prefix: '',
      _objectKey: 'object-key',
    })

    await expect(loadPrivateWatermarkAssetBuffer({ req, id: 'asset-1', root })).resolves.toEqual(bytes)
    expect(findByID).toHaveBeenCalledWith(expect.objectContaining({
      collection: 'watermark-assets',
      id: 'asset-1',
      overrideAccess: false,
      req,
      showHiddenFields: true,
    }))
  })

  it('rejects unauthenticated callers before querying Payload', async () => {
    const { root } = await createFixture()
    const { req, findByID } = createRequest({}, false)

    await expect(loadPrivateWatermarkAssetBuffer({ req, id: 'asset-1', root }))
      .rejects.toThrow('Authentication is required')
    expect(findByID).not.toHaveBeenCalled()
  })

  it('rejects unsafe filenames and unsupported MIME types', async () => {
    const { root } = await createFixture()
    const unsafe = createRequest({ filename: '../secret.png', mimeType: 'image/png' })
    await expect(loadPrivateWatermarkAssetBuffer({ req: unsafe.req, id: 'x', root }))
      .rejects.toThrow('invalid filename')

    const unsupported = createRequest({ filename: 'logo.png', mimeType: 'image/svg+xml' })
    await expect(loadPrivateWatermarkAssetBuffer({ req: unsupported.req, id: 'x', root }))
      .rejects.toThrow('PNG, JPEG or WebP')
  })

  it('rejects a missing private asset file', async () => {
    const { root } = await createFixture()
    const { req } = createRequest({
      filename: 'missing.png',
      mimeType: 'image/png',
      filesize: 10,
      prefix: '',
      _objectKey: 'object-key',
    })

    await expect(loadPrivateWatermarkAssetBuffer({ req, id: 'x', root }))
      .rejects.toThrow('ENOENT')
  })

  it('uses the persisted relative prefix with the object key', async () => {
    const { root, bytes } = await createFixture()
    await mkdir(path.join(root, 'watermarks', 'images', 'custom', 'object-key'), {
      recursive: true,
    })
    await writeFile(
      path.join(root, 'watermarks', 'images', 'custom', 'object-key', 'logo.png'),
      Uint8Array.from(bytes),
    )
    const { req } = createRequest({
      filename: 'logo.png',
      mimeType: 'image/png',
      filesize: bytes.length,
      prefix: 'custom',
      _objectKey: 'object-key',
    })

    await expect(loadPrivateWatermarkAssetBuffer({ req, id: 'x', root }))
      .resolves.toEqual(bytes)
  })

  it('rejects invalid object keys and prefixes', async () => {
    const { root } = await createFixture()
    const invalidObjectKey = createRequest({
      filename: 'logo.png',
      mimeType: 'image/png',
      filesize: 10,
      prefix: '',
      _objectKey: '../escape',
    })
    await expect(loadPrivateWatermarkAssetBuffer({
      req: invalidObjectKey.req,
      id: 'x',
      root,
    })).rejects.toThrow('invalid object key')

    const invalidPrefix = createRequest({
      filename: 'logo.png',
      mimeType: 'image/png',
      filesize: 10,
      prefix: '../escape',
      _objectKey: 'object-key',
    })
    await expect(loadPrivateWatermarkAssetBuffer({
      req: invalidPrefix.req,
      id: 'x',
      root,
    })).rejects.toThrow('invalid prefix')
  })

  it('does not read a private asset when Payload access control rejects it', async () => {
    const { root } = await createFixture()
    const findByID = vi.fn().mockRejectedValue(new Error('Forbidden'))
    const req = {
      user: { id: 'user-1' },
      payload: { findByID },
    } as never

    await expect(loadPrivateWatermarkAssetBuffer({ req, id: 'asset-1', root }))
      .rejects.toThrow('Forbidden')
    expect(findByID).toHaveBeenCalledWith(expect.objectContaining({
      collection: 'watermark-assets',
      id: 'asset-1',
      overrideAccess: false,
      showHiddenFields: true,
    }))
  })

  it('rejects assets over the configured size limit', async () => {
    const { root } = await createFixture()
    const { req } = createRequest({
      filename: 'logo.png',
      mimeType: 'image/png',
      filesize: 6 * 1024 * 1024,
    })
    await expect(loadPrivateWatermarkAssetBuffer({ req, id: 'x', root }))
      .rejects.toThrow('allowed file size')
  })
})
