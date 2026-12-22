// @vitest-environment node

import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { cloudStoragePlugin } from '@payloadcms/plugin-cloud-storage'
import type { CollectionConfig, Config, PayloadRequest } from 'payload'

import { createLocalMediaStorageAdapter } from '../../../src/utilities/media-storage/local-adapter'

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

})
