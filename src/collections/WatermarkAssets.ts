import type { CollectionConfig } from 'payload'

import path from 'node:path'

import { authenticated } from '@/access/authenticated'
import { getMediaStorageRoot } from '@/utilities/media-storage/storage-root'

const storageRoot = getMediaStorageRoot()

export function useWatermarkAssetMainUrl({
  doc,
}: {
  doc: Record<string, unknown>
}): Record<string, unknown> {
  const original = doc.original
  const url = doc.url

  if (
    url &&
    typeof url === 'string' &&
    original &&
    typeof original === 'object'
  ) {
    const originalData = original as Record<string, unknown>
    originalData.url = url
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
    components: {
      edit: {
        Upload: '@/components/WatermarkAssetsUpload',
      },
    },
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
