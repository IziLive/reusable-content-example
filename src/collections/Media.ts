import { createFolderField, type CollectionConfig } from 'payload'

import path from 'path'
import { fileURLToPath } from 'url'

import { anyone } from '../access/anyone'
import { authenticated } from '../access/authenticated'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export const Media: CollectionConfig = {
  slug: 'media',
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
    // Upload to the public/media directory in Next.js making them publicly accessible even outside of Payload
    staticDir: path.resolve(dirname, '../../public/media'),
    adminThumbnail: 'thumbnail'
  },
}
