// @vitest-environment node

import { mkdtemp, mkdir, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { MediaFileStore, createMediaFileStore } from '../../../src/utilities/media-storage/file-store'

describe('MediaFileStore', () => {
  let temporaryRoot: string
  let root: string
  let store: MediaFileStore

  beforeEach(async () => {
    temporaryRoot = await mkdtemp(path.join(os.tmpdir(), 'media-file-store-'))
    root = path.join(temporaryRoot, 'storage')
    store = new MediaFileStore({ root })
  })

  afterEach(async () => {
    vi.unstubAllEnvs()
    await rm(temporaryRoot, { recursive: true, force: true })
  })

  it('requires an explicit root and never falls back to public/media', () => {
    vi.stubEnv('MEDIA_STORAGE_ROOT', '')

    expect(() => createMediaFileStore()).toThrow(/MEDIA_STORAGE_ROOT/)
    expect(() => new MediaFileStore({ root: 'public/media' })).toThrow(/absolute path/)
  })

  it.each([
    '../outside.txt',
    'images/../../outside.txt',
    '/etc/passwd',
    'C:/Windows/win.ini',
    'C:\\Windows\\win.ini',
    'images//photo.jpg',
    './photo.jpg',
    'images/./photo.jpg',
    'images/../photo.jpg',
    'images/photo.jpg\0.png',
  ])('rejects unsafe storage key: %s', async (key) => {
    await expect(store.readFile(key)).rejects.toThrow()
  })

  it('creates nested directories and atomically writes and reads a file', async () => {
    await store.writeFile('originals/2026/12/photo.txt', 'first')
    expect((await store.readFile('originals/2026/12/photo.txt')).toString()).toBe('first')

    await store.writeFile('originals/2026/12/photo.txt', 'replacement')
    expect((await store.readFile('originals/2026/12/photo.txt')).toString()).toBe('replacement')
  })

  it('removes a temporary file when atomic rename fails', async () => {
    await store.ensureDirectory('processed/2026/12')
    await mkdir(path.join(root, 'processed/2026/12/target-directory'))

    await expect(
      store.writeFile('processed/2026/12/target-directory', 'cannot replace a directory'),
    ).rejects.toThrow()

    const files = await readdir(path.join(root, 'processed/2026/12'))
    expect(files).toEqual(['target-directory'])
  })

  it('copies without overwriting an existing destination', async () => {
    await store.writeFile('originals/source.txt', 'source')
    await store.copyFile('originals/source.txt', 'processed/new-copy.txt')
    expect((await store.readFile('processed/new-copy.txt')).toString()).toBe('source')

    await store.writeFile('processed/copy.txt', 'keep-me')

    await expect(store.copyFile('originals/source.txt', 'processed/copy.txt')).rejects.toMatchObject({
      code: 'EEXIST',
    })
    expect((await store.readFile('processed/copy.txt')).toString()).toBe('keep-me')
  })

  it('deletes idempotently and reports missing files accurately', async () => {
    await store.deleteFile('processed/missing.txt')
    expect(await store.exists('processed/missing.txt')).toBe(false)

    await store.writeFile('processed/file.txt', 'data')
    expect(await store.exists('processed/file.txt')).toBe(true)
    await store.deleteFile('processed/file.txt')
    await store.deleteFile('processed/file.txt')
    expect(await store.exists('processed/file.txt')).toBe(false)
  })

  it.skipIf(process.platform === 'win32')('rejects symlinks that point outside the storage root', async () => {
    const outside = path.join(temporaryRoot, 'outside')
    await mkdir(outside)
    await writeFile(path.join(outside, 'secret.txt'), 'secret')
    await store.ensureRoot()
    await symlink(outside, path.join(root, 'escape'), 'dir')

    await expect(store.readFile('escape/secret.txt')).rejects.toThrow(/Symbolic links/)
  })

  it.skipIf(process.platform === 'win32')('rejects a storage root that is itself a symlink', async () => {
    const realRoot = path.join(temporaryRoot, 'real-storage')
    const linkedRoot = path.join(temporaryRoot, 'linked-storage')
    await mkdir(realRoot)
    await symlink(realRoot, linkedRoot, 'dir')

    const linkedStore = new MediaFileStore({ root: linkedRoot })
    await expect(linkedStore.ensureRoot()).rejects.toThrow(/symlink/)
  })

  it('returns file metadata for an existing file', async () => {
    await store.writeFile('processed/file.txt', 'metadata')
    const metadata = await store.stat('processed/file.txt')

    expect(metadata.isFile()).toBe(true)
    expect(await readFile(path.join(root, 'processed/file.txt'), 'utf8')).toBe('metadata')
  })
})
