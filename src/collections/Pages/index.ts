import type { CollectionConfig } from 'payload'

import { authenticated } from '../../access/authenticated'
import { authenticatedOrPublished } from '../../access/authenticatedOrPublished'
import { Content } from '../../blocks/Content/config'
import { FormBlock } from '@/blocks/FormBlock/config'
import { ReusableContent } from '@/blocks/ReusableContent/config'
import { VerticalNavigation } from '@/blocks/VerticalNavigation/config'
import { RelatedMaterials } from '@/blocks/RelatedMaterials/config'
import { hero } from '@/heros/config'
import { populatePublishedAt } from '../../hooks/populatePublishedAt'
import { generatePreviewPath } from '../../utilities/generatePreviewPath'
import { revalidateDelete, revalidatePage } from './hooks/revalidatePage'

import {
  MetaDescriptionField,
  MetaImageField,
  MetaTitleField,
  OverviewField,
  PreviewField,
} from '@payloadcms/plugin-seo/fields'

export const Pages: CollectionConfig<'pages'> = {
  slug: 'pages',
  access: {
    create: authenticated,
    delete: authenticated,
    read: authenticatedOrPublished,
    update: authenticated,
  },
  // This config controls what's populated by default when a page is referenced
  // https://payloadcms.com/docs/queries/select#defaultpopulate-collection-config-property
  // Type safe if the collection slug generic is passed to `CollectionConfig` - `CollectionConfig<'pages'>
  defaultPopulate: {
    title: true,
    slug: true,
    listing: {
      excerpt: true,
      cardImage: true,
    },
    meta: {
      description: true,
    },
  },
  admin: {
    defaultColumns: ['title', 'slug', 'updatedAt'],
    livePreview: {
      url: ({ data, req }) =>
        generatePreviewPath({
          slug: data?.slug,
          collection: 'pages',
          req,
        }),
    },
    preview: (data, { req }) =>
      generatePreviewPath({
        slug: data?.slug as string,
        collection: 'pages',
        req,
      }),
    useAsTitle: 'title',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    {
      type: 'tabs',
      tabs: [
        {
          fields: [hero],
          label: 'Hero',
        },
        {
          fields: [
            {
              name: 'topArea',
              type: 'blocks',
              label: 'Top Area',
              blocks: [Content, FormBlock, ReusableContent, VerticalNavigation, RelatedMaterials],
              admin: {
                initCollapsed: true,
              },
            },
            {
              name: 'layout',
              type: 'blocks',
              label: 'Main Area',
              blocks: [Content, FormBlock, ReusableContent, VerticalNavigation, RelatedMaterials],
              required: true,
              admin: {
                initCollapsed: true,
              },
            },
            {
              name: 'sidebar',
              type: 'group',
              label: 'Sidebar',
              fields: [
                {
                  name: 'enabled',
                  type: 'checkbox',
                  label: 'Enable Sidebar',
                  defaultValue: false,
                },
                {
                  name: 'width',
                  type: 'select',
                  label: 'Sidebar Width',
                  defaultValue: 'oneThird',
                  options: [
                    {
                      label: 'Narrow (25%)',
                      value: 'oneQuarter',
                    },
                    {
                      label: 'Standard (33%)',
                      value: 'oneThird',
                    },
                    {
                      label: 'Wide (50%)',
                      value: 'oneHalf',
                    },
                  ],
                  admin: {
                    condition: (_data, siblingData) => siblingData?.enabled === true,
                  },
                },
                {
                  name: 'blocks',
                  type: 'blocks',
                  label: 'Sidebar Content',
                  blocks: [Content, FormBlock, ReusableContent, VerticalNavigation, RelatedMaterials],
                  admin: {
                    initCollapsed: true,
                    condition: (_data, siblingData) => siblingData?.enabled === true,
                  },
                },
              ],
            },
            {
              name: 'bottomArea',
              type: 'blocks',
              label: 'Bottom Area',
              blocks: [Content, FormBlock, ReusableContent, VerticalNavigation, RelatedMaterials],
              admin: {
                initCollapsed: true,
              },
            },
          ],
          label: 'Page Areas',
        },
        {
          name: 'listing',
          label: 'Listing',
          fields: [
            {
              name: 'categories',
              type: 'relationship',
              relationTo: 'categories',
              hasMany: true,
              admin: {
                description: 'Select the categories this page belongs to.',
              },
            },
            {
              name: 'cardImage',
              type: 'upload',
              relationTo: 'media',
              admin: {
                description: 'Image used in category and material listing cards. Independent from the Hero image.',
              },
            },
            {
              name: 'excerpt',
              type: 'textarea',
              admin: {
                description: 'Short summary displayed in listing cards.',
              },
            },
          ],
        },
        {
          name: 'meta',
          label: 'SEO',
          fields: [
            OverviewField({
              titlePath: 'meta.title',
              descriptionPath: 'meta.description',
              imagePath: 'meta.image',
            }),
            MetaTitleField({
              hasGenerateFn: true,
            }),
            MetaImageField({
              relationTo: 'media',
            }),

            MetaDescriptionField({}),
            PreviewField({
              // if the `generateUrl` function is configured
              hasGenerateFn: true,

              // field paths to match the target field for data
              titlePath: 'meta.title',
              descriptionPath: 'meta.description',
            }),
          ],
        },
      ],
    },
    {
      name: 'publishedAt',
      type: 'date',
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'slug',
      type: 'slug',
      useAsSlug: 'title',
    },
  ],
  hooks: {
    afterChange: [revalidatePage],
    beforeChange: [populatePublishedAt],
    afterDelete: [revalidateDelete],
  },
  versions: {
    drafts: {
      autosave: {
        interval: 100, // We set this interval for optimal live preview
      },
      schedulePublish: true,
    },
    maxPerDoc: 50,
  },
}
