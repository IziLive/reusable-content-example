// @vitest-environment node

import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import type { CollectionConfig, PayloadRequest } from 'payload'
import sharp from 'sharp'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  Media,
  getMediaAdminThumbnail,
  setMediaAdminOriginalUrl,
} from '../../../src/collections/Media'
import { createLocalMediaStorageAdapter } from '../../../src/utilities/media-storage/local-adapter'
import { handleMediaAdminOriginal } from '../../../src/utilities/media-storage/admin-original-endpoint'

describe('protected Media Admin original endpoint', () => {
  let root = ''

  afterEach(async () => {
    if (root) {
      await rm(root, { recursive: true, force: true })
      root = ''
    }
  })

  it('returns the original bytes to an authorized Admin user with private headers', async () => {
    const { req, original, processed, findByID, adminAccess } = await createRequest()

    const response = await handleMediaAdminOriginal(req)

    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toBe('image/png')
    expect(response.headers.get('Cache-Control')).toBe('private, no-store')
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff')
    const responseBytes = Buffer.from(await response.arrayBuffer())
    expect(responseBytes).toEqual(original)
    expect(responseBytes).not.toEqual(processed)
    expect(adminAccess).toHaveBeenCalledOnce()
    expect(findByID).toHaveBeenCalledWith(expect.objectContaining({
      collection: 'media',
      id: '507f1f77bcf86cd799439011',
      overrideAccess: false,
      showHiddenFields: true,
    }))
  })

  it('rejects unauthenticated requests before loading the document', async () => {
    const { req, findByID } = await createRequest({ authenticated: false })

    const response = await handleMediaAdminOriginal(req)

    expect(response.status).toBe(401)
    expect(findByID).not.toHaveBeenCalled()
  })

  it('rejects an authenticated user without Payload Admin access', async () => {
    const { req, findByID, adminAccess } = await createRequest({ adminAccess: false })

    const response = await handleMediaAdminOriginal(req)

    expect(response.status).toBe(403)
    expect(adminAccess).toHaveBeenCalledOnce()
    expect(findByID).not.toHaveBeenCalled()
  })

  it('uses the protected original URL only for Payload Admin users', async () => {
    const { req, adminAccess } = await createRequest()
    const adminDoc = {
      id: '507f1f77bcf86cd799439011',
      url: '/api/media/file/main.png',
      original: { filename: 'source.png' },
    }

    await setMediaAdminOriginalUrl({ doc: adminDoc, req })

    expect(adminDoc.url).toBe('/api/media/admin-original/507f1f77bcf86cd799439011')
    expect(adminAccess).toHaveBeenCalledOnce()

    adminAccess.mockResolvedValue(false)
    const ordinaryDoc = {
      id: '507f1f77bcf86cd799439011',
      url: '/api/media/file/main.png',
      original: { filename: 'source.png' },
    }

    await setMediaAdminOriginalUrl({ doc: ordinaryDoc, req })

    expect(ordinaryDoc.url).toBe('/api/media/file/main.png')
    expect(adminAccess).toHaveBeenCalledTimes(2)

    req.user = null
    const publicDoc = {
      id: '507f1f77bcf86cd799439011',
      url: '/api/media/file/main.png',
      original: { filename: 'source.png' },
    }

    await setMediaAdminOriginalUrl({ doc: publicDoc, req })

    expect(publicDoc.url).toBe('/api/media/file/main.png')
    expect(adminAccess).toHaveBeenCalledTimes(2)
  })

  it('handles missing and malformed Media IDs without reading files', async () => {
    const { req, findByID } = await createRequest({ missing: true })

    expect((await handleMediaAdminOriginal(req)).status).toBe(404)
    expect(findByID).toHaveBeenCalledOnce()

    req.routeParams = { id: 'not-an-object-id' }
    expect((await handleMediaAdminOriginal(req)).status).toBe(404)
    expect(findByID).toHaveBeenCalledOnce()
  })

  it('returns 404 when the Media original is absent from storage', async () => {
    const { req, findByID } = await createRequest()
    findByID.mockResolvedValue({
      id: '507f1f77bcf86cd799439011',
      original: {
        filename: 'missing.png',
        prefix: 'originals/2026/12',
        _objectKey: 'missing-key',
        mimeType: 'image/png',
      },
    })

    expect((await handleMediaAdminOriginal(req)).status).toBe(404)
  })

  it('keeps public original requests blocked and public variants readable', async () => {
    const { req, processed, staticHandler, document } = await createRequest()

    const originalResponse = await staticHandler(req, {
      doc: document,
      headers: new Headers(),
      params: {
        collection: 'media',
        filename: document.original!.filename!,
        isOriginal: true,
        operation: 'read',
      },
    })
    expect(originalResponse).toBeInstanceOf(Response)
    expect((originalResponse as Response).status).toBe(404)

    const variantResponse = await staticHandler(req, {
      doc: document,
      headers: new Headers(),
      params: {
        collection: 'media',
        filename: document.variants!.thumbnail!.filename!,
        operation: 'read',
      },
    })
    expect(variantResponse).toBeInstanceOf(Response)
    expect((variantResponse as Response).status).toBe(200)
    expect(Buffer.from(await (variantResponse as Response).arrayBuffer())).toEqual(processed)
  })

  it('does not allow an original filename or prefix to escape Media Storage', async () => {
    const { req, findByID } = await createRequest()
    findByID.mockResolvedValue({
      id: '507f1f77bcf86cd799439011',
      original: {
        filename: 'secret.txt',
        prefix: '../../',
        mimeType: 'text/plain',
      },
    })

    const response = await handleMediaAdminOriginal(req)

    expect(response.status).toBe(500)
    expect(await response.text()).toBe('')
  })

  it('configures the Admin thumbnail endpoint and returns null without an original', () => {
    const upload = Media.upload
    expect(upload && typeof upload === 'object').toBe(true)
    if (!upload || typeof upload !== 'object') throw new Error('Expected upload config')

    expect(upload.adminThumbnail).toBe(getMediaAdminThumbnail)
    expect(getMediaAdminThumbnail({
      doc: { id: '507f1f77bcf86cd799439011', original: { filename: 'source.png' } },
    })).toBe('/api/media/admin-original/507f1f77bcf86cd799439011')
    expect(getMediaAdminThumbnail({
      doc: { id: '507f1f77bcf86cd799439011' },
    })).toBeNull()

    expect(Media.hooks?.afterRead).toContain(setMediaAdminOriginalUrl)
    expect(Media.endpoints).toEqual([
      expect.objectContaining({
        path: '/admin-original/:id',
        method: 'get',
        disableAuth: false,
      }),
    ])
  })

  async function createRequest(options: {
    authenticated?: boolean
    adminAccess?: boolean
    missing?: boolean
  } = {}) {
    root = await mkdtemp(path.join(os.tmpdir(), 'admin-original-'))
    const original = await sharp({
      create: {
        width: 120,
        height: 80,
        channels: 4,
        background: { r: 20, g: 100, b: 200, alpha: 1 },
      },
    }).png().toBuffer()
    const processed = await sharp({
      create: {
        width: 120,
        height: 80,
        channels: 4,
        background: { r: 220, g: 40, b: 20, alpha: 1 },
      },
    }).png().toBuffer()

    const document = {
      id: '507f1f77bcf86cd799439011',
      filename: 'main.png',
      prefix: 'processed/2026/12',
      _objectKey: 'main-key',
      mimeType: 'image/png',
      original: {
        filename: 'source.png',
        prefix: 'originals/2026/12',
        _objectKey: 'source-key',
        mimeType: 'image/png',
      },
      variants: {
        thumbnail: {
          filename: 'thumbnail.png',
          prefix: 'processed/2026/12',
          _objectKey: 'main-key',
          mimeType: 'image/png',
        },
      },
    }

    await mkdir(path.join(root, 'originals/2026/12/source-key'), { recursive: true })
    await mkdir(path.join(root, 'processed/2026/12/main-key'), { recursive: true })
    await writeFile(
      path.join(root, 'originals/2026/12/source-key/source.png'),
      Uint8Array.from(original),
    )
    await writeFile(
      path.join(root, 'processed/2026/12/main-key/thumbnail.png'),
      Uint8Array.from(processed),
    )

    const collection = {
      slug: 'media',
      fields: [],
      upload: {
        staticDir: path.join(root, 'processed'),
      },
    } as CollectionConfig
    const adapter = createLocalMediaStorageAdapter({
      root,
      useCompositePrefixes: true,
    })({ collection, prefix: '' })
    const staticHandler = adapter.staticHandler

    const findByID = vi.fn().mockResolvedValue(options.missing ? null : document)
    const adminAccess = vi.fn().mockResolvedValue(options.adminAccess !== false)
    const req = {
      headers: new Headers(),
      method: 'GET',
      routeParams: { id: document.id },
      user: options.authenticated === false
        ? null
        : { id: 'admin-1', collection: 'users' },
      payload: {
        config: {
          admin: {
            user: 'users',
          },
        },
        collections: {
          media: {
            config: {
              upload: {
                handlers: [staticHandler],
              },
            },
          },
          users: {
            config: {
              access: {
                admin: adminAccess,
              },
            },
          },
        },
        findByID,
        logger: {
          error: vi.fn(),
        },
      },
    } as unknown as PayloadRequest

    return {
      req,
      original,
      processed,
      findByID,
      adminAccess,
      staticHandler,
      document,
    }
  }
})
