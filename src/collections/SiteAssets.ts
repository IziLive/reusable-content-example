import type { CollectionConfig } from 'payload'
import path from 'node:path'

import { authenticated } from '@/access/authenticated'
import { getMediaStorageRoot } from '@/utilities/media-storage/storage-root'

/**
 * Public brand assets (logos and favicon files).
 * Kept separate from Media so SVG and ICO files never enter the image
 * transformation / watermark pipeline.
 */
export const SiteAssets: CollectionConfig = {
  slug: 'site-assets',
  admin: {
    group: 'Media',
    useAsTitle: 'filename',
    defaultColumns: ['filename', 'mimeType', 'filesize', 'updatedAt'],
    description: 'Logos and favicon files used by the site identity settings.',
  },
  access: {
    create: authenticated,
    delete: authenticated,
    read: () => true,
    update: authenticated,
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      label: 'Alternative text',
    },
  ],
  upload: {
    staticDir: path.join(getMediaStorageRoot(), 'site-assets'),
    mimeTypes: [
      'image/svg+xml',
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/x-icon',
      'image/vnd.microsoft.icon',
    ],
    crop: false,
    focalPoint: false,
  },
}
