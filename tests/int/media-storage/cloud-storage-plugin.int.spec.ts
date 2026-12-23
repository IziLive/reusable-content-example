// @vitest-environment node

import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { cloudStoragePlugin } from '@payloadcms/plugin-cloud-storage'
import type { CollectionConfig, Config, PayloadRequest } from 'payload'
import sharp from 'sharp'

import { createLocalMediaStorageAdapter } from '../../../src/utilities/media-storage/local-adapter'
import { setMediaStoragePrefixesBeforeChange } from '../../../src/utilities/media-storage/media-storage-prefixes'
import { buildUploadOutput } from '../../../node_modules/payload/dist/uploads/generateFileData/output/buildUploadOutput.js'

describe('Payload beta.10 cloud-storage plugin integration', () => {
  let root = ''

  afterEach(async () => {
    if (root) {
      await rm(root, { recursive: true, force: true })
      root = ''
    }
  })

  it('registers the local adapter and preserves Payload-managed access control', async () => {
    root = await mkdtemp(path.join(os.tmpdir(), 'payload-cloud-plugin-'))

    const collection: CollectionConfig = {
      slug: 'mediaStorageTest',
      fields: [],
      upload: {
        staticDir: root,
      },
    }

    // The test slug is intentionally isolated and is not part of this app's generated UploadCollectionSlug union.
    const plugin = cloudStoragePlugin({
      collections: {
        mediaStorageTest: {
          adapter: createLocalMediaStorageAdapter({ root }),
          prefix: 'mediaStorageTest',
        },
      },
    } as Parameters<typeof cloudStoragePlugin>[0])

    const config = plugin({
      collections: [collection],
    } as unknown as Config)

    const configuredCollection = config.collections?.find(
      ({ slug }) => slug === 'mediaStorageTest',
    )
    expect(configuredCollection).toBeDefined()

    const fieldNames = configuredCollection?.fields.flatMap((field) =>
      'name' in field ? [field.name] : [],
    )
    expect(fieldNames).toEqual(expect.arrayContaining(['url', 'original', 'prefix', '_objectKey']))

    const upload = configuredCollection?.upload
    expect(upload && typeof upload === 'object').toBe(true)
    if (!upload || typeof upload !== 'object' || !upload.fileOperations) return

    expect(upload.adapter).toBe('local-media-storage')
    expect(upload.disableLocalStorage).toBe(true)
    expect(upload.fileOperations.copy).toBeTypeOf('function')
    expect(upload.fileOperations.delete).toBeTypeOf('function')
    expect(upload.fileOperations.stage).toBeTypeOf('function')

    // The adapter's static handler is registered while Payload's access-control
    // path remains enabled (disablePayloadAccessControl is intentionally omitted).
    expect(upload.handlers).toHaveLength(1)
    const staticHandler = upload.handlers?.[0]
    if (!staticHandler) throw new Error('Expected registered static handler')

    const req = {
      context: {},
      headers: new Headers(),
      payload: {
        collections: {
          mediaStorageTest: { config: configuredCollection },
        },
        logger: { error: () => undefined },
      },
    } as unknown as PayloadRequest

    const stagedObjects: Array<{ key: string; remove: () => Promise<void> }> = []
    const fileKey = 'mediaStorageTest/photo.jpg'

    const staged = await upload.fileOperations.stage({
      data: {
        filename: 'photo.jpg',
        filesize: 7,
        mimeType: 'image/jpeg',
        width: 1,
        height: 1,
        variants: {},
      },
      files: [
        {
          path: '/tmp/photo.jpg',
          buffer: Buffer.from('payload'),
        },
      ],
      req,
      trackStagedObject: (object) => stagedObjects.push(object),
    })

    expect(staged.metadata).toEqual({})
    expect(stagedObjects.map(({ key }) => key)).toEqual([fileKey])

    const readStaged = await staticHandler(req, {
      doc: { id: 'test', filename: 'photo.jpg', prefix: 'mediaStorageTest', mimeType: 'image/jpeg' } as never,
      params: { collection: 'mediaStorageTest', filename: 'photo.jpg' },
    })
    expect(readStaged).toBeInstanceOf(Response)
    if (!(readStaged instanceof Response)) throw new Error('Expected static handler response')
    expect(readStaged.status).toBe(200)
    expect(await readStaged.text()).toBe('payload')

    const copiedKey = 'mediaStorageTest/copied/photo.jpg'
    await upload.fileOperations.copy({
      from: fileKey,
      to: copiedKey,
      req,
      trackStagedObject: (object) => stagedObjects.push(object),
    })

    const readCopied = await staticHandler(req, {
      doc: { id: 'copy', filename: 'photo.jpg', prefix: 'mediaStorageTest/copied', mimeType: 'image/jpeg' } as never,
      params: { collection: 'mediaStorageTest', filename: 'photo.jpg' },
    })
    expect(readCopied).toBeInstanceOf(Response)
    if (!(readCopied instanceof Response)) throw new Error('Expected copied static handler response')
    expect(readCopied.status).toBe(200)
    expect(await readCopied.text()).toBe('payload')

    await upload.fileOperations.delete({ key: copiedKey, req })

    const readDeleted = await staticHandler(req, {
      doc: { id: 'copy', filename: 'photo.jpg', prefix: 'mediaStorageTest/copied', mimeType: 'image/jpeg' } as never,
      params: { collection: 'mediaStorageTest', filename: 'photo.jpg' },
    })
    expect(readDeleted).toBeInstanceOf(Response)
    if (!(readDeleted instanceof Response)) throw new Error('Expected deleted static handler response')
    expect(readDeleted.status).toBe(404)
  })
  it('stores private watermark assets beneath the collection prefix with composite prefixes', async () => {
    root = await mkdtemp(path.join(os.tmpdir(), 'payload-watermark-cloud-plugin-'))

    const collection: CollectionConfig = {
      slug: 'watermark-assets',
      fields: [],
      access: {
        read: ({ req }) => Boolean(req.user),
      },
      upload: {
        staticDir: path.join(root, 'watermarks', 'images'),
        mimeTypes: ['image/png', 'image/jpeg', 'image/webp'],
      },
    }

    const plugin = cloudStoragePlugin({
      useCompositePrefixes: true,
      collections: {
        'watermark-assets': {
          adapter: createLocalMediaStorageAdapter({ root, useCompositePrefixes: true }),
          prefix: 'watermarks/images',
        },
      },
    } as Parameters<typeof cloudStoragePlugin>[0])

    const config = plugin({ collections: [collection] } as unknown as Config)
    const configuredCollection = config.collections?.find(
      ({ slug }) => slug === 'watermark-assets',
    )
    expect(configuredCollection).toBeDefined()

    const upload = configuredCollection?.upload
    if (!upload || typeof upload !== 'object' || !upload.fileOperations) {
      throw new Error('Expected cloud storage file operations')
    }

    expect(upload.disableLocalStorage).toBe(true)
    expect(upload.adapter).toBe('local-media-storage')
    expect(configuredCollection?.access?.read).toBe(collection.access?.read)

    const req = {
      context: {},
      headers: new Headers(),
      payload: {
        collections: {
          'watermark-assets': { config: configuredCollection },
        },
        logger: { error: () => undefined },
      },
    } as unknown as PayloadRequest

    const stagedObjects: Array<{ key: string; remove: () => Promise<void> }> = []
    const staged = await upload.fileOperations.stage({
      data: {
        filename: 'brand-mark.png',
        filesize: 7,
        mimeType: 'image/png',
      },
      files: [
        {
          path: '/tmp/brand-mark.png',
          buffer: Buffer.from('private'),
        },
      ],
      req,
      trackStagedObject: (object) => stagedObjects.push(object),
    })

    expect(staged.metadata).toEqual({})
    expect(stagedObjects.map(({ key }) => key)).toEqual([
      'watermarks/images/brand-mark.png',
    ])

    const staticHandler = upload.handlers?.[0]
    if (!staticHandler) throw new Error('Expected private static handler')
    const response = await staticHandler(req, {
      doc: {
        id: 'watermark-test',
        filename: 'brand-mark.png',
        mimeType: 'image/png',
      } as never,
      params: {
        collection: 'watermark-assets',
        filename: 'brand-mark.png',
      },
    })
    expect(response).toBeInstanceOf(Response)
    if (!(response instanceof Response)) throw new Error('Expected static handler response')
    expect(response.status).toBe(200)
    expect(await response.text()).toBe('private')
  })

  it('stores the source original separately from the public main file and variants', async () => {
    root = await mkdtemp(path.join(os.tmpdir(), 'payload-media-cloud-plugin-'))

    const collection: CollectionConfig = {
      slug: 'media',
      fields: [],
      upload: {
        staticDir: path.join(root, 'processed'),
      },
    }

    const plugin = cloudStoragePlugin({
      useCompositePrefixes: true,
      collections: {
        media: {
          adapter: createLocalMediaStorageAdapter({ root, useCompositePrefixes: true }),
        },
      },
    } as Parameters<typeof cloudStoragePlugin>[0])

    const config = plugin({ collections: [collection] } as unknown as Config)
    const configuredCollection = config.collections?.find(({ slug }) => slug === 'media')
    const upload = configuredCollection?.upload
    if (!upload || typeof upload !== 'object' || !upload.fileOperations) {
      throw new Error('Expected media cloud storage file operations')
    }

    const data = {
      filename: 'main.webp',
      prefix: 'processed/2026/12',
      _objectKey: 'main-key',
      original: {
        filename: 'source.png',
        prefix: 'originals/2026/12',
        _objectKey: 'source-key',
      },
      variants: {
        thumbnail: {
          filename: 'thumbnail.webp',
          prefix: 'processed/2026/12',
          _objectKey: 'main-key',
        },
      },
    }

    const req = {
      context: {},
      headers: new Headers(),
      payload: {
        collections: { media: { config: configuredCollection } },
        logger: { error: () => undefined },
      },
    } as unknown as PayloadRequest

    const stagedObjects: Array<{ key: string; remove: () => Promise<void> }> = []
    await upload.fileOperations.stage({
      data,
      files: [
        {
          path: '/tmp/main.webp',
          buffer: Buffer.from('processed-main'),
          role: { type: 'default' },
        },
        {
          path: '/tmp/source.png',
          buffer: Buffer.from('original-source'),
          role: { type: 'original' },
        },
        {
          path: '/tmp/thumbnail.webp',
          buffer: Buffer.from('processed-thumbnail'),
          role: { type: 'size', sizeKey: 'thumbnail' },
        },
      ],
      req,
      trackStagedObject: (object) => stagedObjects.push(object),
    })

    expect(stagedObjects.map(({ key }) => key).sort()).toEqual([
      'originals/2026/12/source-key/source.png',
      'processed/2026/12/main-key/main.webp',
      'processed/2026/12/main-key/thumbnail.webp',
    ])

    const staticHandler = upload.handlers?.[0]
    if (!staticHandler) throw new Error('Expected media static handler')

    const mainResponse = await staticHandler(req, {
      doc: data as never,
      params: { collection: 'media', filename: 'main.webp' },
    })
    expect(mainResponse).toBeInstanceOf(Response)
    if (!(mainResponse instanceof Response)) throw new Error('Expected main response')
    expect(await mainResponse.text()).toBe('processed-main')

    const variantResponse = await staticHandler(req, {
      doc: data as never,
      params: { collection: 'media', filename: 'thumbnail.webp' },
    })
    expect(variantResponse).toBeInstanceOf(Response)
    if (!(variantResponse instanceof Response)) throw new Error('Expected variant response')
    expect(await variantResponse.text()).toBe('processed-thumbnail')

    const originalResponse = await staticHandler(req, {
      doc: data as never,
      params: {
        collection: 'media',
        filename: 'source.png',
        isOriginal: true,
        operation: 'transform',
      },
    })
    expect(originalResponse).toBeInstanceOf(Response)
    if (!(originalResponse instanceof Response)) throw new Error('Expected original response')
    expect(await originalResponse.text()).toBe('original-source')
  })

  it('keeps default and original destinations separate when their object keys match', async () => {
    root = await mkdtemp(path.join(os.tmpdir(), 'payload-media-same-key-'))

    const collection: CollectionConfig = {
      slug: 'media',
      fields: [],
      upload: {
        staticDir: path.join(root, 'processed'),
      },
    }

    const plugin = cloudStoragePlugin({
      useCompositePrefixes: true,
      collections: {
        media: {
          adapter: createLocalMediaStorageAdapter({ root, useCompositePrefixes: true }),
        },
      },
    } as Parameters<typeof cloudStoragePlugin>[0])

    const config = plugin({ collections: [collection] } as unknown as Config)
    const configuredCollection = config.collections?.find(({ slug }) => slug === 'media')
    const upload = configuredCollection?.upload
    if (!upload || typeof upload !== 'object' || !upload.fileOperations) {
      throw new Error('Expected media cloud storage file operations')
    }

    const data = {
      filename: 'source.png',
      prefix: 'processed/2026/12',
      _objectKey: 'shared-key',
      original: {
        filename: 'source.png',
        prefix: 'originals/2026/12',
        _objectKey: 'shared-key',
      },
    }
    const req = {
      context: {},
      headers: new Headers(),
      payload: {
        collections: { media: { config: configuredCollection } },
        logger: { error: () => undefined },
      },
    } as unknown as PayloadRequest

    await upload.fileOperations.stage({
      data,
      files: [
        {
          path: '/tmp/source.png',
          buffer: Buffer.from('processed-main'),
          role: { type: 'default' },
        },
        {
          path: '/tmp/source.png',
          buffer: Buffer.from('original-source'),
          role: { type: 'original' },
        },
      ],
      req,
      trackStagedObject: () => undefined,
    })

    await expect(
      readFile(path.join(root, 'processed/2026/12/shared-key/source.png'), 'utf8'),
    ).resolves.toBe('processed-main')
    await expect(
      readFile(path.join(root, 'originals/2026/12/shared-key/source.png'), 'utf8'),
    ).resolves.toBe('original-source')
  })

  it('creates a separate original file for a new untransformed cloud upload', async () => {
    root = await mkdtemp(path.join(os.tmpdir(), 'payload-media-new-upload-'))

    const source = await sharp({
      create: { width: 2, height: 2, channels: 4, background: '#336699' },
    }).png().toBuffer()
    const collection = {
      slug: 'media',
      fields: [],
      upload: {
        disableLocalStorage: true,
        staticDir: path.join(root, 'processed'),
      },
    } as CollectionConfig
    const req = {
      context: {},
      file: { name: 'source.png' },
      headers: new Headers(),
      payload: {
        config: {
          routes: { api: '/api' },
          serverURL: 'http://localhost',
        },
        logger: { error: () => undefined },
      },
    } as unknown as PayloadRequest

    const output = await buildUploadOutput({
      collection: collection as never,
      file: {
        name: 'source.png',
        mimetype: 'image/png',
        data: source,
        size: source.length,
      } as never,
      focalPoint: { hasChange: false },
      isAppliedAtRequest: false,
      isResettingCrop: false,
      pipelineDoc: {},
      pipelineOriginalDoc: {},
      req,
      shouldOverwriteExistingFiles: true,
      storage: {
        canStoreOriginal: true,
        hasManagedCloudStorage: true,
        providerOriginal: undefined,
        shouldStageCloudFiles: true,
      },
    })

    expect(output.files.map(({ role }) => role?.type).sort()).toEqual(['default', 'original'])
    const main = output.fileData as Record<string, unknown>
    const original = main.original as Record<string, unknown>
    expect(original._objectKey).not.toBe(main._objectKey)

    const uploadData = await setMediaStoragePrefixesBeforeChange({
      data: output.fileData,
      req,
    } as never) as Record<string, unknown>
    const originalData = uploadData.original as Record<string, unknown>
    const monthPath = String(uploadData.prefix).slice('processed/'.length)
    expect(String(originalData.prefix)).toBe(`originals/${monthPath}`)

    const plugin = cloudStoragePlugin({
      useCompositePrefixes: true,
      collections: {
        media: {
          adapter: createLocalMediaStorageAdapter({ root, useCompositePrefixes: true }),
        },
      },
    } as Parameters<typeof cloudStoragePlugin>[0])
    const config = plugin({ collections: [collection] } as unknown as Config)
    const configuredCollection = config.collections?.find(({ slug }) => slug === 'media')
    const upload = configuredCollection?.upload
    if (!upload || typeof upload !== 'object' || !upload.fileOperations) {
      throw new Error('Expected media cloud storage file operations')
    }

    const variant = {
      filename: 'thumbnail.webp',
      prefix: `processed/${monthPath}`,
      _objectKey: uploadData._objectKey,
    }
    uploadData.variants = { thumbnail: variant }
    output.files.push({
      path: '/tmp/thumbnail.webp',
      buffer: Buffer.from('processed-thumbnail'),
      role: { type: 'size', sizeKey: 'thumbnail' },
    })

    req.payload.collections = {
      media: { config: configuredCollection },
    } as never
    await upload.fileOperations.stage({
      data: uploadData,
      files: output.files,
      req,
      trackStagedObject: () => undefined,
    })

    const mainKey = String(uploadData._objectKey)
    const originalKey = String(originalData._objectKey)
    await expect(
      readFile(path.join(root, 'originals', monthPath, originalKey, 'source.png')),
    ).resolves.toEqual(source)
    await expect(
      readFile(path.join(root, 'processed', monthPath, mainKey, 'source.png')),
    ).resolves.toEqual(source)
    await expect(
      readFile(path.join(root, 'processed', monthPath, mainKey, 'thumbnail.webp'), 'utf8'),
    ).resolves.toBe('processed-thumbnail')
  })

  it('assigns UTC month prefixes to source and visitor-facing representations before cloud staging', async () => {
    const req = { file: { name: 'upload.png' } }
    const result = await setMediaStoragePrefixesBeforeChange({
      data: {
        filename: 'processed.webp',
        original: { filename: 'source.png' },
        variants: {
          thumbnail: { filename: 'thumbnail.webp' },
          square: null,
        },
      },
      req,
    } as never) as Record<string, unknown>

    const prefix = String(result.prefix)
    expect(prefix.startsWith('processed/')).toBe(true)
    const monthPath = prefix.slice('processed/'.length)
    const [year, month] = monthPath.split('/')
    expect(year).toMatch(/^\d{4}$/)
    expect(month).toMatch(/^\d{2}$/)
    expect((result.original as Record<string, unknown>).prefix).toBe(`originals/${monthPath}`)
    const variants = result.variants as Record<string, Record<string, unknown> | null>
    expect(variants.thumbnail?.prefix).toBe(`processed/${monthPath}`)
    expect(variants.square).toBeNull()
  })

})
