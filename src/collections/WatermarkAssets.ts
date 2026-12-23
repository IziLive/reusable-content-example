import type { CollectionConfig } from 'payload'

import path from 'node:path'

import { authenticated } from '@/access/authenticated'
import { getMediaStorageRoot } from '@/utilities/media-storage/storage-root'

const storageRoot = getMediaStorageRoot()

/**
 * Private source assets used to render image watermarks.
 * This collection is intentionally separate from public Media.
 */
export const WatermarkAssets: CollectionConfig = {
  slug: 'watermark-assets',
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
