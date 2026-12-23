import type { CollectionConfig } from 'payload'

import path from 'node:path'

import { authenticated } from '@/access/authenticated'
import { getMediaStorageRoot } from '@/utilities/media-storage/storage-root'

const storageRoot = getMediaStorageRoot()

/**
 * Payload's image editor reads original.url. Private original URLs are served
 * through the authenticated collection file route, so use the document URL
 * instead of the inaccessible ?original=true URL in the admin editor.
 */
export function useWatermarkAssetMainUrl({
  doc,
}: {
  doc: Record<string, unknown>
}): Record<string, unknown> {
  const original = doc.original
  const url = doc.url

  if (
    typeof url === 'string' &&
    original &&
    typeof original === 'object'
  ) {
    ;(original as Record<string, unknown>).url = url
  }

  return doc
}

/**
 * Private source assets used to render image watermarks.
 * This collection is intentionally separate from public Media.
 */
export const WatermarkAssets: CollectionConfig = {
  slug: 'watermark-assets',
  hooks: {
    afterRead: [useWatermarkAssetMainUrl],
  },
  access: {
    create: authenticated,
    delete: authenticated,
    read: authenticated,
    update: authenticated,
  },
  admin: {
    defaultColumns: ['filename', 'filesize', 'updatedAt'],
    description: 'Private image files used only as watermark overlays.',
    useAsTitle: 'filename',
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      label: 'Description',
    },
  ],
  upload: {
    staticDir: path.join(storageRoot, 'watermarks', 'images'),
    mimeTypes: ['image/png', 'image/jpeg', 'image/webp'],
    crop: false,
    focalPoint: false,
  },
}
