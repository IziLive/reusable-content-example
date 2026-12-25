import { createFolderField, type CollectionConfig } from 'payload'

import { anyone } from '../access/anyone'
import { authenticated } from '../access/authenticated'
import { mediaAdminOriginalEndpoint } from '@/utilities/media-storage/admin-original-endpoint'
import { getMediaStorageRoot } from '@/utilities/media-storage/storage-root'
import { setMediaStoragePrefixesBeforeChange } from '@/utilities/media-storage/media-storage-prefixes'

const storageRoot = getMediaStorageRoot()

export function getMediaAdminThumbnail({
  doc,
}: {
  doc: Record<string, unknown>
}): string | null {
  return typeof doc.url === 'string' && doc.url.length > 0 ? doc.url : null
}

export const Media: CollectionConfig = {
  slug: 'media',
  hooks: {
    beforeChange: [setMediaStoragePrefixesBeforeChange],
  },
  admin: {
    enableRichTextRelationship: true,
    components: {
      edit: {
        beforeDocumentControls: ['@/components/MediaOriginalLink#MediaOriginalLink'],
      },
    },
  },
  access: {
    create: authenticated,
    delete: authenticated,
    read: anyone,
    update: authenticated,
  },
  endpoints: [mediaAdminOriginalEndpoint],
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
    mimeTypes: ['image/svg+xml', 'image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/gif', 'image/x-icon', 'image/vnd.microsoft.icon'],
    // The cloud adapter owns file writes; this private root is only Payload's upload metadata path.
    staticDir: storageRoot,
    adminThumbnail: getMediaAdminThumbnail,
  },
}
