import type { CollectionBeforeChangeHook } from 'payload'

import { getUtcMediaDatePath } from './image-processor'

type UploadRepresentation = Record<string, unknown> & {
  prefix?: string
}

type MediaUploadData = Record<string, unknown> & {
  original?: UploadRepresentation | null
  variants?: Record<string, UploadRepresentation | null | undefined>
}

/**
 * Assigns independent storage roots to the source and visitor-facing files.
 * Payload's cloud-storage stage resolves the prefix from each FileToSave role,
 * so the original and every generated size can live in their own tree.
 */
export const setMediaStoragePrefixesBeforeChange: CollectionBeforeChangeHook = ({
  data,
  req,
}) => {
  if (!req.file || !data || typeof data !== 'object' || Array.isArray(data)) {
    return data
  }

  const uploadData = data as MediaUploadData
  const datePath = getUtcMediaDatePath()
  const originalPrefix = `originals/${datePath}`
  const processedPrefix = `processed/${datePath}`

  return {
    ...uploadData,
    prefix: processedPrefix,
    ...(uploadData.original
      ? {
          original: {
            ...uploadData.original,
            prefix: originalPrefix,
          },
        }
      : {}),
    ...(uploadData.variants
      ? {
          variants: Object.fromEntries(
            Object.entries(uploadData.variants).map(([name, variant]) => [
              name,
              variant ? { ...variant, prefix: processedPrefix } : variant,
            ]),
          ),
        }
      : {}),
  }
}
