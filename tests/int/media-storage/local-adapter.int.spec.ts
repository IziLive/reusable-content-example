// @vitest-environment node

import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { PayloadRequest } from 'payload'

import { createLocalMediaStorageAdapter } from '../../../src/utilities/media-storage/local-adapter'

describe('Local media storage adapter', () => {
  let root: string
  let adapter: ReturnType<ReturnType<typeof createLocalMediaStorageAdapter>>
  let collection: Parameters<ReturnType<ReturnType<typeof createLocalMediaStorageAdapter>>['handleUpload']>[0]['collection']
  let req: PayloadRequest

  beforeEach(async () => {
    root = await mkdtemp(path.join(os.tmpdir(), 'local-media-adapter-'))
    adapter = createLocalMediaStorageAdapter({ root })({
      collection: { slug: 'media' } as typeof collection,
      prefix: 'media',
    })
    collection = { slug: 'media' } as typeof collection
    req = {
      headers: new Headers(),
      payload: { logger: { error: vi.fn() } },
    } as unknown as PayloadRequest
  })

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  it('stores uploaded bytes at the fully resolved storage path', async () => {
    await adapter.handleUpload({
      collection,
      data: { filename: 'photo.jpg' },
      file: {
        buffer: Buffer.from('image-bytes'),
        filename: 'photo.jpg',
        filesize: 11,
        mimeType: 'image/jpeg',
      },
      req,
      storageFilePath: 'media/2026/12/photo.jpg',
    })

    const response = await adapter.staticHandler(req, {
      doc: {
        id: 'media-1',
        filename: 'photo.jpg',
        mimeType: 'image/jpeg',
        prefix: 'media/2026/12',
      } as never,
      params: { collection: 'media', filename: 'photo.jpg' },
    })

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('image/jpeg')
    expect(Buffer.from(await response.arrayBuffer()).toString()).toBe('image-bytes')
  })

  it('serves original and variant representations from their own prefixes', async () => {
    await adapter.handleUpload({
      collection,
      data: {},
      file: {
        buffer: Buffer.from('original'),
        filename: 'original.jpg',
        filesize: 8,
        mimeType: 'image/jpeg',
      },
      req,
      storageFilePath: 'media/originals/original.jpg',
    })
    await adapter.handleUpload({
      collection,
      data: {},
      file: {
        buffer: Buffer.from('small'),
        filename: 'small.webp',
        filesize: 5,
        mimeType: 'image/webp',
      },
      req,
      storageFilePath: 'media/processed/small.webp',
    })

    const doc = {
      id: 'media-2',
      filename: 'small.webp',
      mimeType: 'image/webp',
      prefix: 'media/processed',
      original: {
        filename: 'original.jpg',
        mimeType: 'image/jpeg',
        prefix: 'media/originals',
      },
    } as never

    const publicOriginal = await adapter.staticHandler(req, {
      doc,
      params: { collection: 'media', filename: 'original.jpg', isOriginal: true },
    })
    const transformerOriginal = await adapter.staticHandler(req, {
      doc,
      params: {
        collection: 'media',
        filename: 'original.jpg',
        isOriginal: true,
        operation: 'transform',
      },
    })
    const variant = await adapter.staticHandler(req, {
      doc,
      params: { collection: 'media', filename: 'small.webp' },
    })

    expect(publicOriginal.status).toBe(404)
    expect(Buffer.from(await transformerOriginal.arrayBuffer()).toString()).toBe('original')
    expect(Buffer.from(await variant.arrayBuffer()).toString()).toBe('small')
  })


  it('resolves a document with Payload read access when the route does not pass one', async () => {
    const find = vi.fn().mockResolvedValue({
      docs: [
        {
          id: 'media-query',
          filename: 'queried.jpg',
          mimeType: 'image/jpeg',
          prefix: 'media',
        },
      ],
    })
    const request = {
      ...req,
      payload: { ...req.payload, find },
    } as unknown as PayloadRequest

    await adapter.handleUpload({
      collection,
      data: {},
      file: {
        buffer: Buffer.from('queried'),
        filename: 'queried.jpg',
        filesize: 7,
        mimeType: 'image/jpeg',
      },
      req: request,
      storageFilePath: 'media/queried.jpg',
    })

    const response = await adapter.staticHandler(request, {
      params: { collection: 'media', filename: 'queried.jpg' },
    })

    expect(response.status).toBe(200)
    expect(Buffer.from(await response.arrayBuffer()).toString()).toBe('queried')
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({ overrideAccess: false, collection: 'media' }),
    )
  })

  it('uses the requested prefix when resolving a document and never substitutes the main file for an original', async () => {
    const find = vi.fn().mockResolvedValue({
      docs: [
        {
          id: 'media-prefixed',
          filename: 'same.jpg',
          mimeType: 'image/jpeg',
          prefix: 'media/2026/12',
          original: {
            filename: 'source.jpg',
            prefix: 'media/originals',
            mimeType: 'image/jpeg',
          },
        },
      ],
    })
    const request = {
      ...req,
      payload: { ...req.payload, find },
    } as unknown as PayloadRequest

    await adapter.handleUpload({
      collection,
      data: {},
      file: {
        buffer: Buffer.from('main'),
        filename: 'same.jpg',
        filesize: 4,
        mimeType: 'image/jpeg',
      },
      req: request,
      storageFilePath: 'media/2026/12/same.jpg',
    })

    const response = await adapter.staticHandler(request, {
      params: {
        collection: 'media',
        filename: 'same.jpg',
        prefix: 'media/2026/12',
      },
    })
    expect(response.status).toBe(200)
    expect(Buffer.from(await response.arrayBuffer()).toString()).toBe('main')
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          or: expect.arrayContaining([
            expect.objectContaining({ prefix: { equals: 'media/2026/12' } }),
          ]),
        }),
      }),
    )

    const originalOnly = await adapter.staticHandler(req, {
      doc: {
        id: 'media-original-mismatch',
        filename: 'same.jpg',
        prefix: 'media/2026/12',
        original: { filename: 'source.jpg', prefix: 'media/originals' },
      } as never,
      params: { collection: 'media', filename: 'same.jpg', isOriginal: true },
    })
    expect(originalOnly.status).toBe(404)
  })

  it('supports byte ranges and rejects invalid ranges', async () => {
    await adapter.handleUpload({
      collection,
      data: {},
      file: {
        buffer: Buffer.from('0123456789'),
        filename: 'range.txt',
        filesize: 10,
        mimeType: 'text/plain',
      },
      req,
      storageFilePath: 'media/range.txt',
    })

    const doc = { id: 'media-3', filename: 'range.txt', prefix: 'media' } as never
    const partialReq = {
      ...req,
      headers: new Headers({ range: 'bytes=2-5' }),
    } as PayloadRequest
    const partial = await adapter.staticHandler(partialReq, {
      doc,
      params: { collection: 'media', filename: 'range.txt' },
    })

    expect(partial.status).toBe(206)
    expect(partial.headers.get('content-range')).toBe('bytes 2-5/10')
    expect(Buffer.from(await partial.arrayBuffer()).toString()).toBe('2345')

    const invalidReq = {
      ...req,
      headers: new Headers({ range: 'bytes=30-40' }),
    } as PayloadRequest
    const invalid = await adapter.staticHandler(invalidReq, {
      doc,
      params: { collection: 'media', filename: 'range.txt' },
    })
    expect(invalid.status).toBe(416)
  })

  it('returns 404 for unknown files and unsupported upload references', async () => {
    const missing = await adapter.staticHandler(req, {
      doc: { id: 'missing', filename: 'missing.jpg' } as never,
      params: { collection: 'media', filename: 'missing.jpg' },
    })
    const uploadReference = await adapter.staticHandler(req, {
      params: {
        collection: 'media',
        filename: 'pending.jpg',
        uploadReference: { prefix: 'media' },
      },
    })

    expect(missing.status).toBe(404)
    expect(uploadReference.status).toBe(404)
  })

  it('removes staged uploads on rollback without touching an earlier file', async () => {
    await adapter.handleUpload({
      collection,
      data: {},
      file: {
        buffer: Buffer.from('committed-version'),
        filename: 'same.jpg',
        filesize: 17,
        mimeType: 'image/jpeg',
      },
      req,
      storageFilePath: 'media/committed/same.jpg',
    })
    await adapter.handleUpload({
      collection,
      data: {},
      file: {
        buffer: Buffer.from('staged-version'),
        filename: 'same.jpg',
        filesize: 14,
        mimeType: 'image/jpeg',
      },
      req,
      storageFilePath: 'media/staging/same.jpg',
    })

    // Payload's file-operation manager calls deleteFile for a staged object
    // when the surrounding document operation rolls back.
    await adapter.deleteFile({
      collection,
      req,
      storageFilePath: 'media/staging/same.jpg',
    })

    const committed = await adapter.staticHandler(req, {
      doc: {
        id: 'media-committed',
        filename: 'same.jpg',
        prefix: 'media/committed',
      } as never,
      params: { collection: 'media', filename: 'same.jpg' },
    })
    const rolledBack = await adapter.staticHandler(req, {
      doc: {
        id: 'media-staging',
        filename: 'same.jpg',
        prefix: 'media/staging',
      } as never,
      params: { collection: 'media', filename: 'same.jpg' },
    })

    expect(committed.status).toBe(200)
    expect(await committed.text()).toBe('committed-version')
    expect(rolledBack.status).toBe(404)
  })

  it('removes empty nested directories but preserves storage root directories and non-empty folders', async () => {
    await adapter.handleUpload({
      collection,
      data: {},
      file: {
        buffer: Buffer.from('remove-me'),
        filename: 'remove.jpg',
        filesize: 9,
        mimeType: 'image/jpeg',
      },
      req,
      storageFilePath: 'images/2026/12/remove.jpg',
    })
    await adapter.handleUpload({
      collection,
      data: {},
      file: {
        buffer: Buffer.from('keep-me'),
        filename: 'keep.jpg',
        filesize: 7,
        mimeType: 'image/jpeg',
      },
      req,
      storageFilePath: 'images/2026/12/keep.jpg',
    })

    await adapter.deleteFile({
      collection,
      req,
      storageFilePath: 'images/2026/12/remove.jpg',
    })

    await expect(mkdir(path.join(root, 'images', '2026', '12'))).rejects.toMatchObject({
      code: 'EEXIST',
    })
    await expect(mkdir(path.join(root, 'images'))).rejects.toMatchObject({
      code: 'EEXIST',
    })

    await adapter.deleteFile({
      collection,
      req,
      storageFilePath: 'images/2026/12/keep.jpg',
    })

    await expect(
      import('node:fs/promises').then(({ stat }) => stat(path.join(root, 'images', '2026'))),
    ).rejects.toMatchObject({ code: 'ENOENT' })
    await expect(
      import('node:fs/promises').then(({ stat }) => stat(path.join(root, 'images'))),
    ).resolves.toMatchObject({ isDirectory: expect.any(Function) })
  })

  it('copies without overwriting and deletes idempotently', async () => {
    await adapter.handleUpload({
      collection,
      data: {},
      file: {
        buffer: Buffer.from('copy-me'),
        filename: 'source.jpg',
        filesize: 7,
        mimeType: 'image/jpeg',
      },
      req,
      storageFilePath: 'media/source.jpg',
    })

    await adapter.copyFile({
      collection: collection as never,
      from: 'media/source.jpg',
      req,
      to: 'media/copy.jpg',
    })
    await expect(
      adapter.copyFile({
        collection: collection as never,
        from: 'media/source.jpg',
        req,
        to: 'media/copy.jpg',
      }),
    ).rejects.toMatchObject({ code: 'EEXIST' })

    await adapter.deleteFile({
      collection,
      req,
      storageFilePath: 'media/copy.jpg',
    })
    await adapter.deleteFile({
      collection,
      req,
      storageFilePath: 'media/copy.jpg',
    })
    await adapter.handleDelete({
      collection,
      doc: { id: 'media-4', filename: 'source.jpg' } as never,
      filename: 'source.jpg',
      req,
      storageFilePath: 'media/source.jpg',
    })

    const missing = await adapter.staticHandler(req, {
      doc: { id: 'media-4', filename: 'source.jpg', prefix: 'media' } as never,
      params: { collection: 'media', filename: 'source.jpg' },
    })
    expect(missing.status).toBe(404)
  })

  it('supports suffix byte ranges and ignores malformed or multi-range requests', async () => {
    await adapter.handleUpload({
      collection,
      data: {},
      file: {
        buffer: Buffer.from('0123456789'),
        filename: 'suffix.txt',
        filesize: 10,
        mimeType: 'text/plain',
      },
      req,
      storageFilePath: 'media/suffix.txt',
    })
    const doc = { id: 'media-suffix', filename: 'suffix.txt', prefix: 'media' } as never

    const suffixReq = {
      ...req,
      headers: new Headers({ range: 'bytes=-3' }),
    } as PayloadRequest
    const suffix = await adapter.staticHandler(suffixReq, {
      doc,
      params: { collection: 'media', filename: 'suffix.txt' },
    })
    expect(suffix.status).toBe(206)
    expect(suffix.headers.get('content-range')).toBe('bytes 7-9/10')
    expect(Buffer.from(await suffix.arrayBuffer()).toString()).toBe('789')

    for (const range of ['not-a-range', 'bytes=abc-def', 'bytes=0-1,4-5']) {
      const malformedReq = {
        ...req,
        headers: new Headers({ range }),
      } as PayloadRequest
      const response = await adapter.staticHandler(malformedReq, {
        doc,
        params: { collection: 'media', filename: 'suffix.txt' },
      })
      expect(response.status).toBe(200)
      expect(Buffer.from(await response.arrayBuffer()).toString()).toBe('0123456789')
    }
  })

  it('supports weak If-None-Match comparison and wildcard validators', async () => {
    await adapter.handleUpload({
      collection,
      data: {},
      file: {
        buffer: Buffer.from('etag-body'),
        filename: 'etag.txt',
        filesize: 9,
        mimeType: 'text/plain',
      },
      req,
      storageFilePath: 'media/etag.txt',
    })
    const doc = { id: 'media-etag', filename: 'etag.txt', prefix: 'media' } as never
    const first = await adapter.staticHandler(req, {
      doc,
      params: { collection: 'media', filename: 'etag.txt' },
    })
    const etag = first.headers.get('etag')
    expect(etag).toMatch(/^W\//)

    const conditionalReq = {
      ...req,
      headers: new Headers({ 'if-none-match': etag!.replace(/^W\//, '') }),
    } as PayloadRequest
    const conditional = await adapter.staticHandler(conditionalReq, {
      doc,
      params: { collection: 'media', filename: 'etag.txt' },
    })
    expect(conditional.status).toBe(304)
    expect(conditional.headers.get('content-length')).toBeNull()

    const wildcardReq = {
      ...req,
      headers: new Headers({ 'if-none-match': '*' }),
    } as PayloadRequest
    const wildcard = await adapter.staticHandler(wildcardReq, {
      doc,
      params: { collection: 'media', filename: 'etag.txt' },
    })
    expect(wildcard.status).toBe(304)
  })

  it('answers HEAD without opening a response body and ignores Range', async () => {
    await adapter.handleUpload({
      collection,
      data: {},
      file: {
        buffer: Buffer.from('head-body'),
        filename: 'head.txt',
        filesize: 9,
        mimeType: 'text/plain',
      },
      req,
      storageFilePath: 'media/head.txt',
    })
    const headReq = {
      ...req,
      method: 'HEAD',
      headers: new Headers({ range: 'bytes=0-2' }),
    } as PayloadRequest
    const response = await adapter.staticHandler(headReq, {
      doc: { id: 'media-head', filename: 'head.txt', prefix: 'media' } as never,
      params: { collection: 'media', filename: 'head.txt' },
    })
    expect(response.status).toBe(200)
    expect(response.headers.get('content-length')).toBe('9')
    expect(await response.text()).toBe('')
  })

  it('serves legacy Media files from the old public directory when no storage coordinates exist', async () => {
    const legacyRoot = path.join(root, 'legacy-public-media')
    await mkdir(legacyRoot)
    await writeFile(path.join(legacyRoot, 'legacy-photo.jpg'), 'legacy-image')

    const legacyAdapter = createLocalMediaStorageAdapter({ root, legacyRoot })({
      collection: { slug: 'media' } as typeof collection,
      prefix: '',
    })

    const response = await legacyAdapter.staticHandler(req, {
      doc: {
        id: 'legacy-media',
        filename: 'legacy-photo.jpg',
        mimeType: 'image/jpeg',
      } as never,
      params: { collection: 'media', filename: 'legacy-photo.jpg' },
    })

    expect(response.status).toBe(200)
    expect(await response.text()).toBe('legacy-image')

    const missingNewObject = await legacyAdapter.staticHandler(req, {
      doc: {
        id: 'new-media',
        filename: 'legacy-photo.jpg',
        mimeType: 'image/jpeg',
        prefix: 'processed/2026/12',
        _objectKey: 'new-revision',
      } as never,
      params: { collection: 'media', filename: 'legacy-photo.jpg' },
    })
    expect(missingNewObject.status).toBe(404)
  })

})
