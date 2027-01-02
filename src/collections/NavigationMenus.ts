import type { CollectionAfterChangeHook, CollectionConfig, Field } from 'payload'

import { authenticated } from '../access/authenticated'

import { revalidatePath, revalidateTag } from 'next/cache'

type HomepageMenuItem = {
  id?: string | null
  isHome?: boolean | null
  linkType?: string | null
  reference?: unknown
  [key: string]: unknown
}

const synchronizeHomepage: CollectionAfterChangeHook = async ({ doc, req }) => {
  if (req.context.disableHomeSync) return doc

  const items = (doc.items ?? []) as unknown as HomepageMenuItem[]

  const selectedIndex = items.findIndex(
    (item) =>
      item.isHome === true &&
      item.linkType === 'reference' &&
      Boolean(item.reference),
  )

  // Normalize the current menu: only one valid top-level item may be homepage.
  const normalizedItems = items.map((item, index) => ({
    ...item,
    isHome: index === selectedIndex,
  }))

  const currentMenuNeedsUpdate = items.some(
    (item, index) => item.isHome !== normalizedItems[index].isHome,
  )

  if (currentMenuNeedsUpdate) {
    await req.payload.update({
      collection: 'navigation-menus',
      id: doc.id,
      data: { items: normalizedItems } as never,
      overrideAccess: true,
      req,
      context: {
        disableHomeSync: true,
        disableRevalidate: true,
      },
    })
  }

  // If this menu has no selected homepage, keep the current global assignment.
  if (selectedIndex === -1) return doc

  // Find all menus and clear homepage assignments everywhere except this item.
  const menus = await req.payload.find({
    collection: 'navigation-menus',
    depth: 0,
    limit: 1000,
    pagination: false,
    overrideAccess: true,
    req,
  })

  for (const menu of menus.docs) {
    if (String(menu.id) === String(doc.id)) continue

    const menuItems = (menu.items ?? []) as unknown as HomepageMenuItem[]

    if (!menuItems.some((item) => item.isHome === true)) continue

    await req.payload.update({
      collection: 'navigation-menus',
      id: menu.id,
      data: {
        items: menuItems.map((item) => ({
          ...item,
          isHome: false,
        })),
      } as never,
      overrideAccess: true,
      req,
      context: {
        disableHomeSync: true,
        disableRevalidate: true,
      },
    })
  }

  return doc
}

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
      { label: 'Popup', value: 'popup' },
      { label: 'Cookie settings', value: 'cookieSettings' },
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
      condition: (_: unknown, siblingData: { linkType?: string }) =>
        siblingData?.linkType === 'reference',
    },
    validate: (value: unknown, { siblingData }: { siblingData: any }) =>
      siblingData?.linkType === 'reference' && !value
        ? 'Select a page or category.'
        : true,
  },
  {
    name: 'url',
    type: 'text',
    admin: {
      condition: (_: unknown, siblingData: { linkType?: string }) =>
        siblingData?.linkType === 'custom',
    },
    validate: (value: unknown, { siblingData }: { siblingData: any }) =>
      siblingData?.linkType === 'custom' && !value
        ? 'Enter a URL.'
        : true,
  },
  {
    name: 'popup',
    type: 'relationship',
    relationTo: 'popups',
    admin: {
      condition: (_: unknown, siblingData: { linkType?: string }) =>
        siblingData?.linkType === 'popup',
      description: 'Select the popup to open when clicked.',
    },
    validate: (value: unknown, { siblingData }: { siblingData: any }) =>
      siblingData?.linkType === 'popup' && !value
        ? 'Select the popup.'
        : true,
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
      synchronizeHomepage,
      ({ req: { context, payload } }) => {
        if (!context.disableRevalidate) {
          payload.logger.info('Revalidating header and footer after navigation menu change')
          revalidateTag('global_header', 'max')
          revalidateTag('global_footer', 'max')
          revalidatePath('/', 'page')
        }
      },
    ],
    afterDelete: [
      ({ req: { context, payload } }) => {
        if (!context.disableRevalidate) {
          payload.logger.info('Revalidating header and footer after navigation menu deletion')
          revalidateTag('global_header', 'max')
          revalidateTag('global_footer', 'max')
          revalidatePath('/', 'page')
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
          name: 'isHome',
          type: 'checkbox',
          label: 'Set as homepage',
          defaultValue: false,
          admin: {
            description:
              'Display this page or category at the site root (/). Only one homepage can be assigned across all menus.',
            condition: (_: unknown, siblingData: { linkType?: string }) =>
              siblingData?.linkType === 'reference',
          },
        },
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