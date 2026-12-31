import type { CollectionConfig } from 'payload'

import { anyone } from '../access/anyone'
import { authenticated } from '../access/authenticated'
export const Categories: CollectionConfig = {
  slug: 'categories',
  defaultPopulate: {
    title: true,
    slug: true,
    description: true,
  },
  access: {
    create: authenticated,
    delete: authenticated,
    read: anyone,
    update: authenticated,
  },
  admin: {
    useAsTitle: 'title',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    {
      name: 'showTitle',
      type: 'checkbox',
      label: 'Show title on category page',
      defaultValue: true,
      admin: {
        description: 'Show or hide the category title on its page. The title in navigation remains unchanged.',
      },
    },
    {
      name: 'slug',
      type: 'slug',
      useAsSlug: 'title',
      admin: { position: undefined },
    },
    {
      name: 'description',
      type: 'textarea',
      admin: {
        description: 'A short description of the category for its category page.',
      },
    },
  ],
}
