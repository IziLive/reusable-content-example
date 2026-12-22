import type { ProcessedMediaImageVariant } from './image-processor'
import { getUtcMediaDatePath } from './image-processor'
import type { MediaFileStore } from './file-store'

export type StoredMediaImageVariant = {
  name: string
  key: string
  format: ProcessedMediaImageVariant['format']
  width: number
  height: number
  size: number
}

export type StoreProcessedMediaImageVariantsOptions = {
  store: Pick<MediaFileStore, 'writeFile' | 'exists' | 'deleteFile'>
  mediaId: string
  revision: string
  variants: ProcessedMediaImageVariant[]
  date?: Date
}

/**
 * Persists a complete processed variant set under an immutable revision path.
 * Each file is atomically written by MediaFileStore. If a later write fails,
 * files written by this invocation are removed; existing revision files are
 * never overwritten.
 */
export async function storeProcessedMediaImageVariants(
  options: StoreProcessedMediaImageVariantsOptions,
): Promise<StoredMediaImageVariant[]> {
  const { store, mediaId, revision, variants } = options
  if (!isSafeSegment(mediaId) || !isSafeSegment(revision)) {
    throw new Error('Media ID and revision must be safe path segments')
  }
  if (!Array.isArray(variants) || variants.length === 0) {
    throw new Error('At least one processed image variant is required')
  }

  const datePath = getUtcMediaDatePath(options.date)
  const names = new Set<string>()
  const outputs = variants.map((variant) => {
    if (!isSafeSegment(variant.name) || names.has(variant.name)) {
      throw new Error('Processed variant names must be unique safe path segments')
    }
    names.add(variant.name)
    return {
      ...variant,
      key: `processed/${datePath}/${mediaId}/${revision}/${variant.name}.${variant.format}`,
    }
  })

  // Preflight the full set before writing anything, so a retry cannot replace
  // an existing immutable revision or partially collide with it.
  for (const output of outputs) {
    if (await store.exists(output.key)) {
      throw new Error(`Processed image revision already exists: ${revision}`)
    }
  }

  const written: string[] = []
  try {
    for (const output of outputs) {
      await store.writeFile(output.key, output.buffer)
      written.push(output.key)
    }
  } catch (error) {
    const cleanupErrors: unknown[] = []
    for (const key of written.reverse()) {
      try {
        await store.deleteFile(key)
      } catch (cleanupError) {
        cleanupErrors.push(cleanupError)
      }
    }
    if (cleanupErrors.length > 0) {
      throw new AggregateError([error, ...cleanupErrors], 'Processed image write failed and rollback cleanup was incomplete')
    }
    throw error
  }

  return outputs.map(({ name, key, format, width, height, size }) => ({
    name,
    key,
    format,
    width,
    height,
    size,
  }))
}

function isSafeSegment(value: string): boolean {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(value)
}
