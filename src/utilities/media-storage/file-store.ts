import { randomUUID } from 'node:crypto'
import { constants as fsConstants } from 'node:fs'
import {
  copyFile as copyFileFromFS,
  lstat,
  mkdir,
  open,
  readFile as readFileFromFS,
  realpath,
  rename,
  rmdir,
  unlink,
} from 'node:fs/promises'
import path from 'node:path'

export type MediaFileStoreOptions = {
  root?: string
}

type ResolveOptions = {
  createParents?: boolean
  createFinalDirectory?: boolean
}

/**
 * A filesystem-only storage layer. It deliberately has no Payload or HTTP
 * dependencies and never chooses a public/ directory as a fallback.
 *
 * Keys are storage-relative POSIX paths, not client-provided filesystem paths.
 */
export class MediaFileStore {
  private readonly configuredRoot: string
  private canonicalRoot: string | undefined

  constructor(options: MediaFileStoreOptions = {}) {
    const root = options.root ?? process.env.MEDIA_STORAGE_ROOT

    if (typeof root !== 'string' || root.trim().length === 0) {
      throw new Error('MEDIA_STORAGE_ROOT must be configured explicitly')
    }

    if (root.includes('\0') || !path.isAbsolute(root)) {
      throw new Error('MEDIA_STORAGE_ROOT must be a valid absolute path')
    }

    this.configuredRoot = path.resolve(root)
  }

  /**
   * Create the configured root if necessary and cache its canonical path.
   * The root itself may not be a symlink.
   */
  async ensureRoot(): Promise<string> {
    if (this.canonicalRoot) return this.canonicalRoot

    await mkdir(this.configuredRoot, { recursive: true })

    const rootInfo = await lstat(this.configuredRoot)
    if (rootInfo.isSymbolicLink() || !rootInfo.isDirectory()) {
      throw new Error('MEDIA_STORAGE_ROOT must be a real directory, not a symlink')
    }

    this.canonicalRoot = await realpath(this.configuredRoot)
    return this.canonicalRoot
  }

  async ensureDirectory(key: string): Promise<string> {
    return this.resolvePath(key, {
      createParents: true,
      createFinalDirectory: true,
    })
  }

  async writeFile(key: string, data: Buffer | Uint8Array | string): Promise<void> {
    const destination = await this.resolvePath(key, { createParents: true })
    const parent = path.dirname(destination)
    const temporary = path.join(parent, `.tmp-${randomUUID()}.part`)
    let handle: Awaited<ReturnType<typeof open>> | undefined

    try {
      handle = await open(temporary, 'wx', 0o640)
      const writableData = typeof data === 'string' ? data : Uint8Array.from(data)
      await handle.writeFile(writableData)
      await handle.sync()
      await handle.close()
      handle = undefined

      // The temp file is in the same directory, so rename is atomic on the
      // same filesystem. Replacing a regular destination is intentional.
      await rename(temporary, destination)
    } catch (error) {
      if (handle) await handle.close().catch(() => undefined)
      await unlink(temporary).catch(() => undefined)
      throw error
    }
  }

  async createReadStream(key: string, range?: { start: number; end?: number }) {
    // Open the validated path with O_NOFOLLOW where supported. Using the
    // FileHandle stream API preserves the numeric open flags without passing
    // them to createReadStream's string-only flags option.
    const filePath = await this.resolvePath(key)
    const handle = await open(
      filePath,
      fsConstants.O_RDONLY | (fsConstants.O_NOFOLLOW ?? 0),
    )

    try {
      return handle.createReadStream({
        autoClose: true,
        ...(range ? { start: range.start, ...(range.end === undefined ? {} : { end: range.end }) } : {}),
      })
    } catch (error) {
      await handle.close().catch(() => undefined)
      throw error
    }
  }

  async readFile(key: string): Promise<Buffer> {
    const filePath = await this.resolvePath(key)
    return readFileFromFS(filePath)
  }

  async stat(key: string) {
    const filePath = await this.resolvePath(key)
    return lstat(filePath)
  }

  async exists(key: string): Promise<boolean> {
    const filePath = await this.resolvePath(key)

    try {
      await lstat(filePath)
      return true
    } catch (error) {
      if (isNodeError(error) && error.code === 'ENOENT') return false
      throw error
    }
  }

  /**
   * Copies a file without replacing an existing destination.
   */
  async copyFile(sourceKey: string, destinationKey: string): Promise<void> {
    const source = await this.resolvePath(sourceKey)
    const destination = await this.resolvePath(destinationKey, { createParents: true })

    await copyFileFromFS(source, destination, fsConstants.COPYFILE_EXCL)
  }

  /**
   * Deletes a file. Deleting a missing file is intentionally idempotent.
   */
  async deleteFile(key: string): Promise<void> {
    const filePath = await this.resolvePath(key)
    const root = await this.ensureRoot()

    try {
      await unlink(filePath)
    } catch (error) {
      if (isNodeError(error) && error.code === 'ENOENT') return
      throw error
    }

    // Keep the first-level storage directories (for example, images and
    // watermarks), but remove empty folders beneath them.
    let directory = path.dirname(filePath)
    while (directory !== root) {
      const relative = path.relative(root, directory)
      if (!relative || relative.split(path.sep).length <= 1) break

      try {
        await rmdir(directory)
      } catch (error) {
        if (isNodeError(error) && error.code === 'ENOENT') {
          directory = path.dirname(directory)
          continue
        }
        // A non-empty directory is expected when it still contains other files.
        if (isNodeError(error) && (error.code === 'ENOTEMPTY' || error.code === 'EEXIST')) {
          break
        }
        throw error
      }

      directory = path.dirname(directory)
    }
  }

  private async resolvePath(key: string, options: ResolveOptions = {}): Promise<string> {
    const segments = validateStorageKey(key)
    const root = await this.ensureRoot()
    let current = root

    for (let index = 0; index < segments.length; index += 1) {
      current = path.join(current, segments[index])
      const isFinal = index === segments.length - 1

      try {
        const info = await lstat(current)
        if (info.isSymbolicLink()) {
          throw new Error(`Symbolic links are not allowed inside media storage: ${key}`)
        }
        if (!isFinal && !info.isDirectory()) {
          throw new Error(`A parent path segment is not a directory: ${key}`)
        }
        if (isFinal && options.createFinalDirectory && !info.isDirectory()) {
          throw new Error(`Storage path is not a directory: ${key}`)
        }
      } catch (error) {
        if (!isNodeError(error) || error.code !== 'ENOENT') throw error

        const shouldCreate =
          options.createParents && (!isFinal || options.createFinalDirectory)

        if (shouldCreate) {
          try {
            await mkdir(current)
          } catch (creationError) {
            // Concurrent uploads may create the same directory. Accept that
            // race only when the winner created a real directory, not a link.
            if (!isNodeError(creationError) || creationError.code !== 'EEXIST') {
              throw creationError
            }

            const info = await lstat(current)
            if (info.isSymbolicLink() || !info.isDirectory()) {
              throw new Error(`Unsafe concurrent directory creation: ${key}`)
            }
          }
        }
      }
    }

    const relative = path.relative(root, current)
    if (
      relative === '..' ||
      relative.startsWith(`..${path.sep}`) ||
      path.isAbsolute(relative)
    ) {
      throw new Error('Resolved media path escaped MEDIA_STORAGE_ROOT')
    }

    return current
  }
}

export function createMediaFileStore(root?: string): MediaFileStore {
  return new MediaFileStore({ root })
}

function validateStorageKey(key: string): string[] {
  if (typeof key !== 'string' || key.length === 0 || key.includes('\0')) {
    throw new Error('Storage key must be a non-empty relative path')
  }

  // Storage keys always use POSIX separators, regardless of host OS.
  if (
    key.startsWith('/') ||
    key.startsWith('\\\\') ||
    /^[a-zA-Z]:/.test(key) ||
    key.includes('\\')
  ) {
    throw new Error('Absolute paths and backslashes are not valid storage keys')
  }

  const segments = key.split('/')
  if (segments.some((segment) => segment.length === 0 || segment === '.' || segment === '..')) {
    throw new Error('Storage key contains an invalid path segment')
  }

  return segments
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && 'code' in error
}
