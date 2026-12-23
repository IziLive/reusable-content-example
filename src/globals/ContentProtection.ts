import type { GlobalConfig } from 'payload'

import { authenticated } from '@/access/authenticated'

export const ContentProtection: GlobalConfig = {
  slug: 'content-protection',
  label: 'Content protection',
  access: {
    read: authenticated,
    update: authenticated,
  },
  admin: {
    group: 'Settings',
    description: 'Default protection behavior for public content. Per-page and per-block settings can override these defaults.',
  },
  fields: [
    {
      name: 'textMode',
      type: 'select',
      label: 'Text behavior',
      defaultValue: 'allow',
      options: [
        { label: 'Allow copying', value: 'allow' },
        { label: 'Block ordinary copying', value: 'block' },
        { label: 'Allow copying and append source link', value: 'append-source' },
      ],
      admin: {
        description: 'These browser-side controls are deterrents only. Text remains in the server-rendered HTML.',
      },
    },
    {
      name: 'disableTextSelection',
      type: 'checkbox',
      label: 'Prevent text selection',
      defaultValue: false,
    },
    {
      name: 'blockContextMenu',
      type: 'checkbox',
      label: 'Block the context menu',
      defaultValue: false,
    },
    {
      name: 'protectImages',
      type: 'checkbox',
      label: 'Enable image interaction protection',
      defaultValue: false,
    },
    {
      name: 'preventImageDrag',
      type: 'checkbox',
      label: 'Prevent dragging images',
      defaultValue: true,
      admin: {
        condition: (_, siblingData) => siblingData?.protectImages === true,
      },
    },
    {
      name: 'blockImageContextMenu',
      type: 'checkbox',
      label: 'Block image context menu',
      defaultValue: true,
      admin: {
        condition: (_, siblingData) => siblingData?.protectImages === true,
      },
    },
    {
      name: 'sourceLinkLabel',
      type: 'text',
      label: 'Source link label',
      defaultValue: 'Источник:',
      admin: {
        condition: (_, siblingData) => siblingData?.textMode === 'append-source',
        description: 'Text added before the canonical URL when a visitor copies content.',
      },
    },
  ],
}
