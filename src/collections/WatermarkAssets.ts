import type { CollectionConfig } from 'payload'
import path from 'path'
import { fileURLToPath } from 'url'

import { authenticated } from '@/access/authenticated'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const configuredStorageRoot = process.env.MEDIA_STORAGE_ROOT?.trim()

if (configuredStorageRoot && !path.isAbsolute(configuredStorageRoot)) {
  throw new Error('MEDIA_STORAGE_ROOT must be an absolute path.')
}

if (process.env.NODE_ENV === 'production' && !configuredStorageRoot) {
  throw new Error('MEDIA_STORAGE_ROOT must be set in production.')
}

const storageRoot = configuredStorageRoot ?? path.resolve(dirname, '../../.media-storage')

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
    // Private source logos are intentionally small; originals remain outside public/.
    maxFileSize: 5 * 1024 * 1024,
    mimeTypes: ['image/png', 'image/jpeg', 'image/webp'],
  },
}
