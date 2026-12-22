// @vitest-environment node

import { describe, expect, it } from 'vitest'

import { cloudStoragePlugin } from '@payloadcms/plugin-cloud-storage'
import type { CollectionConfig, Config } from 'payload'

import { createLocalMediaStorageAdapter } from '../../../src/utilities/media-storage/local-adapter'

describe('Payload beta.10 cloud-storage plugin integration', () => {
  it('registers the local adapter and preserves Payload-managed access control', () => {
    const collection: CollectionConfig = {
      slug: 'mediaStorageTest',
      fields: [],
      upload: {
        staticDir: '/tmp/payload-media-storage-plugin-test',
      },
    }

    const plugin = cloudStoragePlugin({
      collections: {
        mediaStorageTest: {
          adapter: createLocalMediaStorageAdapter({
            root: '/tmp/payload-media-storage-plugin-test',
          }),
          prefix: 'mediaStorageTest',
        },
      },
    })

    const config = plugin({
      collections: [collection],
    } as unknown as Config)

    const configuredCollection = config.collections?.find(
      ({ slug }) => slug === 'mediaStorageTest',
    )
    expect(configuredCollection).toBeDefined()

    const fieldNames = configuredCollection?.fields
      .filter((field): field is typeof field & { name: string } => 'name' in field)
      .map(({ name }) => name)

    expect(fieldNames).toEqual(expect.arrayContaining(['url', 'original', 'prefix', '_objectKey']))

    const upload = configuredCollection?.upload
    expect(upload && typeof upload === 'object').toBe(true)
    if (!upload || typeof upload !== 'object') return

    expect(upload.adapter).toBe('local-media-storage')
    expect(upload.disableLocalStorage).toBe(true)
    expect(upload.fileOperations).toBeDefined()
    expect(upload.fileOperations?.copy).toBeTypeOf('function')
    expect(upload.fileOperations?.delete).toBeTypeOf('function')
    expect(upload.fileOperations?.stage).toBeTypeOf('function')

    // The adapter's static handler is registered while Payload's access-control
    // path remains enabled (disablePayloadAccessControl is intentionally omitted).
    expect(upload.handlers).toHaveLength(1)
    expect(upload.skipSafeFetch).toBe(false)
  })
})
