import type { CollectionConfig, Field } from 'payload'

import { authenticated } from '../access/authenticated'

import { revalidateTag } from 'next/cache'

const menuItemFields: Field[] = [
  {
    name: 'label',
    type: 'text',
    required: true,
  },
  {
    name: 'linkType',
    type: 'radio',
    defaultValue: 'none',
    options: [
      { label: 'No link (parent item)', value: 'none' },
      { label: 'Page or category', value: 'reference' },
      { label: 'Custom URL', value: 'custom' },
      { label: 'Всплывающее окно', value: 'popup' },
    ],
    admin: {
      layout: 'horizontal' as const,
    },
  },
  {
    name: 'reference',
    type: 'relationship',
    relationTo: ['pages', 'categories'],
    admin: {
      condition: (_: unknown, siblingData: { linkType?: string }) => siblingData?.linkType === 'reference',
    },
    validate: (value: unknown, { siblingData }: { siblingData: any }) => siblingData?.linkType === 'reference' && !value ? 'Select a page or category.' : true,
  },
  {
    name: 'url',
    type: 'text',
    admin: {
      condition: (_: unknown, siblingData: { linkType?: string }) => siblingData?.linkType === 'custom',
    },
    validate: (value: unknown, { siblingData }: { siblingData: any }) => siblingData?.linkType === 'custom' && !value ? 'Enter a URL.' : true,
  },
  {
    name: 'popup',
    type: 'relationship',
    relationTo: 'popups',
    admin: {
      condition: (_: unknown, siblingData: { linkType?: string }) => siblingData?.linkType === 'popup',
      description: 'Выберите всплывающее окно для открытия при нажатии.',
    },
    validate: (value: unknown, { siblingData }: { siblingData: any }) => siblingData?.linkType === 'popup' && !value ? 'Выберите всплывающее окно.' : true,
  },
]

export const NavigationMenus: CollectionConfig = {
  slug: 'navigation-menus',
  access: {
    create: authenticated,
    delete: authenticated,
    read: () => true,
    update: authenticated,
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'updatedAt'],
    description: 'Menus used by the site header and footer.',
    enableRichTextRelationship: false,
  },
  hooks: {
    afterChange: [
      ({ req: { context, payload } }) => {
        if (!context.disableRevalidate) {
          payload.logger.info('Revalidating header and footer after navigation menu change')
          revalidateTag('global_header', 'max')
          revalidateTag('global_footer', 'max')
        }
      },
    ],
    afterDelete: [
      ({ req: { context, payload } }) => {
        if (!context.disableRevalidate) {
          payload.logger.info('Revalidating header and footer after navigation menu deletion')
          revalidateTag('global_header', 'max')
          revalidateTag('global_footer', 'max')
        }
      },
    ],
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    {
      name: 'items',
      type: 'array',
      labels: {
        singular: 'Menu item',
        plural: 'Menu items',
      },
      admin: {
        initCollapsed: true,
      },
      fields: [
        ...menuItemFields,
        {
          name: 'children',
          type: 'array',
          labels: {
            singular: 'Submenu item',
            plural: 'Submenu items',
          },
          admin: {
            initCollapsed: true,
            description: 'Optional second-level items.',
          },
          fields: menuItemFields,
        },
      ],
    },
  ],
}
