// @vitest-environment node

import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { PayloadRequest } from 'payload'

import { createLocalMediaStorageAdapter } from '../../../src/utilities/media-storage/local-adapter'

// Deliberately exercise Payload beta.10's real internal file-operation manager.
// This import is version-pinned and must be reviewed when Payload is upgraded.
import {
  commitFileOperations,
  deferFileCleanup,
  rollbackFileOperations,
  runFileOperationPlan,
} from '../../../node_modules/payload/dist/uploads/fileVersioning/fileOperationManager.js'

describe('Payload beta.10 file-operation manager with local media adapter', () => {
  let root: string
  let adapter: ReturnType<ReturnType<typeof createLocalMediaStorageAdapter>>
  let collection: Parameters<ReturnType<ReturnType<typeof createLocalMediaStorageAdapter>>['handleUpload']>[0]['collection']
  let req: PayloadRequest

  beforeEach(async () => {
    root = await mkdtemp(path.join(os.tmpdir(), 'payload-file-operations-'))
    collection = { slug: 'mediaStorageTest' } as typeof collection
    adapter = createLocalMediaStorageAdapter({ root })({
      collection,
      prefix: 'mediaStorageTest',
    })
    req = {
      headers: new Headers(),
      payload: { logger: { error: vi.fn() } },
      transactionID: 'isolated-test-transaction',
    } as unknown as PayloadRequest
  })

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  async function upload(storageFilePath: string, filename: string, content: string) {
    await adapter.handleUpload({
      collection,
      data: { filename },
      file: {
        buffer: Buffer.from(content),
        filename,
        filesize: Buffer.byteLength(content),
        mimeType: 'text/plain',
      },
      req,
      storageFilePath,
    })
  }

  it('uses the real Payload manager to roll back a staged replacement and preserve the previous file', async () => {
    await upload('mediaStorageTest/committed/same.txt', 'same.txt', 'committed-version')

    await expect(
      runFileOperationPlan({
        req,
        stage: async ({ trackStagedObject }) => {
          const key = 'mediaStorageTest/staging/same.txt'
          await upload(key, 'same.txt', 'staged-version')
          trackStagedObject({
            key,
            remove: async () => {
              await adapter.deleteFile({ collection, req, storageFilePath: key })
            },
          })
        },
        write: async () => {
          throw new Error('simulated document write failure')
        },
      }),
    ).rejects.toThrow('simulated document write failure')

    await rollbackFileOperations({ req })

    const committed = await adapter.staticHandler(req, {
      doc: {
        id: 'committed',
        filename: 'same.txt',
        prefix: 'mediaStorageTest/committed',
      } as never,
      params: { collection: 'mediaStorageTest', filename: 'same.txt' },
    })
    const staged = await adapter.staticHandler(req, {
      doc: {
        id: 'staged',
        filename: 'same.txt',
        prefix: 'mediaStorageTest/staging',
      } as never,
      params: { collection: 'mediaStorageTest', filename: 'same.txt' },
    })

    expect(committed.status).toBe(200)
    expect(await committed.text()).toBe('committed-version')
    expect(staged.status).toBe(404)
  })

  it('defers cleanup of the previous file until the real Payload manager commits', async () => {
    const previousKey = 'mediaStorageTest/previous/same.txt'
    const nextKey = 'mediaStorageTest/next/same.txt'
    await upload(previousKey, 'same.txt', 'previous-version')

    await runFileOperationPlan({
      req,
      stage: async ({ trackStagedObject }) => {
        await upload(nextKey, 'same.txt', 'next-version')
        trackStagedObject({
          key: nextKey,
          remove: async () => {
            await adapter.deleteFile({ collection, req, storageFilePath: nextKey })
          },
        })
      },
      write: async () => 'document-written',
    })

    await deferFileCleanup({
      req,
      cleanup: async () => {
        await adapter.deleteFile({ collection, req, storageFilePath: previousKey })
      },
    })

    const beforeCommit = await adapter.staticHandler(req, {
      doc: {
        id: 'previous',
        filename: 'same.txt',
        prefix: 'mediaStorageTest/previous',
      } as never,
      params: { collection: 'mediaStorageTest', filename: 'same.txt' },
    })
    expect(beforeCommit.status).toBe(200)
    expect(await beforeCommit.text()).toBe('previous-version')

    await commitFileOperations({ req })

    const previousAfterCommit = await adapter.staticHandler(req, {
      doc: {
        id: 'previous',
        filename: 'same.txt',
        prefix: 'mediaStorageTest/previous',
      } as never,
      params: { collection: 'mediaStorageTest', filename: 'same.txt' },
    })
    const nextAfterCommit = await adapter.staticHandler(req, {
      doc: {
        id: 'next',
        filename: 'same.txt',
        prefix: 'mediaStorageTest/next',
      } as never,
      params: { collection: 'mediaStorageTest', filename: 'same.txt' },
    })

    expect(previousAfterCommit.status).toBe(404)
    expect(nextAfterCommit.status).toBe(200)
    expect(await nextAfterCommit.text()).toBe('next-version')
  })
})
