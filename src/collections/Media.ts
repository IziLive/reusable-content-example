import { createFolderField, type CollectionConfig } from 'payload'

import path from 'node:path'

import { anyone } from '../access/anyone'
import { authenticated } from '../access/authenticated'
import { getMediaStorageRoot } from '@/utilities/media-storage/storage-root'
import { setMediaStoragePrefixesBeforeChange } from '@/utilities/media-storage/media-storage-prefixes'

const storageRoot = getMediaStorageRoot()

export const Media: CollectionConfig = {
  slug: 'media',
  hooks: {
    beforeChange: [setMediaStoragePrefixesBeforeChange],
  },
  admin: {
    enableRichTextRelationship: true,
  },
  access: {
    create: authenticated,
    delete: authenticated,
    read: anyone,
    update: authenticated,
  },
  fields: [
    createFolderField({ relationTo: 'folders' }),
    {
      name: 'alt',
      type: 'text',
      //required: true,
    },
    {
      name: 'caption',
      type: 'text',
    },
    {
      name: 'watermarkMode',
      type: 'select',
      label: 'Watermark behavior',
      defaultValue: 'inherit',
      options: [
        { label: 'Use global settings', value: 'inherit' },
        { label: 'Always apply watermark', value: 'apply' },
        { label: 'Never apply watermark', value: 'disable' },
      ],
      admin: {
        description: 'Use the global watermark policy, force it on for this image, or exclude this image (for example, a logo or interface icon).',
        position: 'sidebar',
      },
    },
  ],
  upload: {
    // Payload uses this path for upload metadata; the cloud adapter writes actual bytes to MEDIA_STORAGE_ROOT.
    staticDir: path.join(storageRoot, 'processed'),
    adminThumbnail: 'thumbnail'
  },
}
