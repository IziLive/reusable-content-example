// @vitest-environment node

import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { createMediaFileStore } from '../../../src/utilities/media-storage/file-store'
import { storeProcessedMediaImageVariants } from '../../../src/utilities/media-storage/processed-image-store'

describe('processed media image storage', () => {
  let root = ''

  afterEach(async () => {
    if (root) {
      await rm(root, { recursive: true, force: true })
      root = ''
    }
  })

  it('stores variants under UTC processed/YYYY/MM using immutable revision keys', async () => {
    root = await mkdtemp(path.join(os.tmpdir(), 'processed-media-'))
    const store = createMediaFileStore(root)
    const result = await storeProcessedMediaImageVariants({
      store,
      mediaId: 'media123',
      revision: 'rev001',
      date: new Date('2026-12-31T23:30:00.000Z'),
      variants: [{
        name: 'small',
        buffer: Buffer.from('webp-bytes'),
        format: 'webp',
        width: 300,
        height: 200,
        size: 10,
      }],
    })

    expect(result).toEqual([{
      name: 'small',
      key: 'processed/2026/12/media123/rev001/small.webp',
      format: 'webp',
      width: 300,
      height: 200,
      size: 10,
    }])
    expect(await store.readFile(result[0].key)).toEqual(Buffer.from('webp-bytes'))
  })

  it('refuses to overwrite an existing revision', async () => {
    root = await mkdtemp(path.join(os.tmpdir(), 'processed-media-'))
    const store = createMediaFileStore(root)
    const options = {
      store,
      mediaId: 'media123',
      revision: 'rev001',
      date: new Date('2026-12-01T00:00:00.000Z'),
      variants: [{
        name: 'small',
        buffer: Buffer.from('first'),
        format: 'webp' as const,
        width: 10,
        height: 10,
        size: 5,
      }],
    }

    await storeProcessedMediaImageVariants(options)
    await expect(storeProcessedMediaImageVariants({
      ...options,
      variants: [{ ...options.variants[0], buffer: Buffer.from('second') }],
    })).rejects.toThrow('revision already exists')
    expect(await store.readFile('processed/2026/12/media123/rev001/small.webp')).toEqual(Buffer.from('first'))
  })

  it('rolls back files written earlier in the set if a later write fails', async () => {
    root = await mkdtemp(path.join(os.tmpdir(), 'processed-media-'))
    const baseStore = createMediaFileStore(root)
    const store = {
      exists: baseStore.exists.bind(baseStore),
      deleteFile: baseStore.deleteFile.bind(baseStore),
      writeFile: async (key: string, data: Buffer) => {
        if (key.endsWith('/second.webp')) throw new Error('simulated disk failure')
        await baseStore.writeFile(key, data)
      },
    }

    await expect(storeProcessedMediaImageVariants({
      store,
      mediaId: 'media123',
      revision: 'rev002',
      date: new Date('2026-12-01T00:00:00.000Z'),
      variants: [
        { name: 'first', buffer: Buffer.from('one'), format: 'webp', width: 10, height: 10, size: 3 },
        { name: 'second', buffer: Buffer.from('two'), format: 'webp', width: 20, height: 20, size: 3 },
      ],
    })).rejects.toThrow('simulated disk failure')

    expect(await baseStore.exists('processed/2026/12/media123/rev002/first.webp')).toBe(false)
  })
})
