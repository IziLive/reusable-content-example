import path from 'node:path'
import { fileURLToPath } from 'node:url'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

/**
 * Resolves the single private media-storage root shared by Payload collections
 * and storage adapters. Production must always use an explicitly mounted path.
 */
export function getMediaStorageRoot(): string {
  const configuredRoot = process.env.MEDIA_STORAGE_ROOT?.trim()

  if (configuredRoot && !path.isAbsolute(configuredRoot)) {
    throw new Error('MEDIA_STORAGE_ROOT must be an absolute path.')
  }

  if (process.env.NODE_ENV === 'production' && !configuredRoot) {
    throw new Error('MEDIA_STORAGE_ROOT must be set in production.')
  }

  return configuredRoot ?? path.resolve(dirname, '../../../.media-storage')
}
