import type { CollectionConfig } from 'payload'

import { authenticated } from '../../access/authenticated'
import { authenticatedOrPublished } from '../../access/authenticatedOrPublished'
import { Content } from '../../blocks/Content/config'
import { FormBlock } from '@/blocks/FormBlock/config'
import { ReusableContent } from '@/blocks/ReusableContent/config'
import { VerticalNavigation } from '@/blocks/VerticalNavigation/config'
import { RelatedMaterials } from '@/blocks/RelatedMaterials/config'
import { CommentsBlock } from '@/blocks/Comments/config'
import { PollBlock } from '@/blocks/Poll/config'
import { QuizBlock } from '@/blocks/Quiz/config'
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

const pageBlocks = [Content, FormBlock, ReusableContent, VerticalNavigation, RelatedMaterials, CommentsBlock, PollBlock, QuizBlock]

export const Pages: CollectionConfig<'pages'> = {
  slug: 'pages',
  access: {
    create: authenticated,
    delete: authenticated,
    read: authenticatedOrPublished,
    update: authenticated,
  },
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
              name: 'commentsEnabled',
              type: 'checkbox',
              label: 'Комментарии включены',
              defaultValue: true,
              admin: {
                description: 'Если блок «Комментарии» не добавлен вручную, они отображаются в самом конце содержимого страницы.',
              },
            },
            {
              name: 'topArea',
              type: 'blocks',
              label: 'Top Area',
              blocks: pageBlocks,
              admin: { initCollapsed: true },
            },
            {
              name: 'layout',
              type: 'blocks',
              label: 'Main Area',
              blocks: pageBlocks,
              required: true,
              admin: { initCollapsed: true },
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
                  admin: {
                    description: 'Включите, чтобы блоки из Sidebar Content отображались на странице.',
                  },
                },
                {
                  name: 'width',
                  type: 'select',
                  label: 'Sidebar Width',
                  defaultValue: 'oneThird',
                  options: [
                    { label: 'Narrow (25%)', value: 'oneQuarter' },
                    { label: 'Standard (33%)', value: 'oneThird' },
                    { label: 'Wide (50%)', value: 'oneHalf' },
                  ],
                  admin: {
                    condition: (_data, siblingData) => siblingData?.enabled === true,
                  },
                },
                {
                  name: 'blocks',
                  type: 'blocks',
                  label: 'Sidebar Content',
                  blocks: pageBlocks,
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
              blocks: pageBlocks,
              admin: { initCollapsed: true },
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
              admin: { description: 'Select the categories this page belongs to.' },
            },
            {
              name: 'cardImage',
              type: 'upload',
              relationTo: 'media',
              admin: { description: 'Image used in category and material listing cards. Independent from the Hero image.' },
            },
            {
              name: 'excerpt',
              type: 'textarea',
              admin: { description: 'Short summary displayed in listing cards.' },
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
            MetaTitleField({ hasGenerateFn: true }),
            MetaImageField({ relationTo: 'media' }),
            MetaDescriptionField({}),
            PreviewField({
              hasGenerateFn: true,
              titlePath: 'meta.title',
              descriptionPath: 'meta.description',
            }),
          ],
        },
      ],
    },
    {
      name: 'contentProtection',
      type: 'group',
      label: 'Защита контента',
      admin: {
        position: 'sidebar',
        description: 'Наследует общие настройки сайта или задаёт собственные для этого материала.',
      },
      fields: [
        {
          name: 'mode',
          type: 'select',
          label: 'Режим защиты',
          defaultValue: 'inherit',
          options: [
            { label: 'Общие настройки сайта', value: 'inherit' },
            { label: 'Индивидуальные настройки', value: 'custom' },
            { label: 'Отключить защиту', value: 'disabled' },
          ],
        },
        {
          name: 'textMode',
          type: 'select',
          label: 'Копирование текста',
          defaultValue: 'allow',
          options: [
            { label: 'Разрешить копирование', value: 'allow' },
            { label: 'Запретить обычное копирование', value: 'block' },
            { label: 'Копировать со ссылкой на источник', value: 'append-source' },
          ],
          admin: { condition: (_, siblingData) => siblingData?.mode === 'custom' },
        },
        {
          name: 'disableTextSelection',
          type: 'checkbox',
          label: 'Запретить выделение текста',
          defaultValue: false,
          admin: { condition: (_, siblingData) => siblingData?.mode === 'custom' },
        },
        {
          name: 'blockContextMenu',
          type: 'checkbox',
          label: 'Блокировать контекстное меню',
          defaultValue: false,
          admin: { condition: (_, siblingData) => siblingData?.mode === 'custom' },
        },
        {
          name: 'protectImages',
          type: 'checkbox',
          label: 'Защищать изображения',
          defaultValue: false,
          admin: { condition: (_, siblingData) => siblingData?.mode === 'custom' },
        },
        {
          name: 'preventImageDrag',
          type: 'checkbox',
          label: 'Запретить перетаскивание изображений',
          defaultValue: true,
          admin: { condition: (_, siblingData) => siblingData?.mode === 'custom' && siblingData?.protectImages === true },
        },
        {
          name: 'blockImageContextMenu',
          type: 'checkbox',
          label: 'Блокировать меню изображений',
          defaultValue: true,
          admin: { condition: (_, siblingData) => siblingData?.mode === 'custom' && siblingData?.protectImages === true },
        },
      ],
    },
    {
      name: 'publishedAt',
      type: 'date',
      admin: { position: 'sidebar' },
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
      autosave: { interval: 100 },
      schedulePublish: true,
    },
    maxPerDoc: 50,
  },
}
