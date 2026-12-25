import type { Block, Field } from 'payload'

import { Content } from '@/blocks/Content/config'
import { FormBlock } from '@/blocks/FormBlock/config'
import { ReusableContent } from '@/blocks/ReusableContent/config'
import { TooltipFeature } from '@/features/Tooltip/feature.server'
import { richTextStyleConfig } from '@/fields/richTextStyleConfig'
import {
  AlignFeature,
  FixedToolbarFeature,
  HeadingFeature,
  InlineToolbarFeature,
  RelationshipFeature,
  TableFeature,
  TextStateFeature,
  UploadFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'

const sectionContentBlocks: Block[] = [Content, FormBlock, ReusableContent]

const createSectionFields = (): Field[] => [
  {
    name: 'type',
    type: 'select',
    label: 'Тип пункта',
    defaultValue: 'link',
    options: [
      { label: 'Ссылка / раздел', value: 'link' },
      { label: 'Вопрос / Ответ', value: 'faq' },
    ],
  },
  {
    name: 'label',
    type: 'text',
    label: 'Название пункта / вопрос',
    required: true,
  },
  {
    name: 'anchor',
    type: 'text',
    label: 'Идентификатор ссылки',
    required: false,
    admin: {
      condition: (_, siblingData) => siblingData?.type !== 'faq',
      description: 'Уникальный идентификатор для ссылки, например engine-cooling.',
    },
    validate: (
      value: Parameters<NonNullable<Extract<Field, { type: 'text' }>['validate']>>[0],
      options: Parameters<NonNullable<Extract<Field, { type: 'text' }>['validate']>>[1],
    ) => {
      const siblingData = options.siblingData as { type?: string | null } | undefined
      if (siblingData?.type === 'faq') return true
      return typeof value === 'string' && value.trim().length > 0
        ? true
        : 'Укажите идентификатор ссылки.'
    },
  },
  {
    name: 'content',
    type: 'blocks',
    label: 'Содержимое раздела',
    blocks: sectionContentBlocks,
    admin: {
      condition: (_, siblingData) => siblingData?.type !== 'faq',
      description: 'Содержимое, которое будет показано при выборе этого пункта.',
    },
  },
  {
    name: 'answer',
    type: 'richText',
    label: 'Ответ',
    admin: {
      condition: (_, siblingData) => siblingData?.type === 'faq',
      description: 'Форматированный ответ. Поддерживаются изображения, ссылки, таблицы и оформление текста.',
    },
    editor: lexicalEditor({
      features: ({ defaultFeatures, rootFeatures }) => [
        ...defaultFeatures,
        ...rootFeatures,
        TextStateFeature({ state: richTextStyleConfig }),
        RelationshipFeature(),
        TooltipFeature(),
        AlignFeature(),
        HeadingFeature({ enabledHeadingSizes: ['h2', 'h3', 'h4'] }),
        FixedToolbarFeature(),
        InlineToolbarFeature(),
        TableFeature(),
        UploadFeature({
          enabledCollections: ['media'],
          collections: {
            media: {
              fields: [
                { name: 'alt', type: 'text' },
                { name: 'caption', type: 'text' },
              ],
            },
          },
        }),
      ],
    }),
  },
]

export const VerticalNavigation: Block = {
  slug: 'verticalNavigation',
  interfaceName: 'VerticalNavigationBlock',
  labels: {
    singular: 'Вертикальное меню',
    plural: 'Вертикальные меню',
  },
  fields: [
    {
      name: 'items',
      type: 'array',
      label: 'Разделы меню',
      minRows: 1,
      fields: [
        ...createSectionFields(),
        {
          name: 'children',
          type: 'array',
          label: 'Вложенные пункты',
          admin: {
            initCollapsed: true,
          },
          fields: createSectionFields(),
        },
      ],
    },
    {
      name: 'accordionMode',
      type: 'select',
      label: 'Поведение вопросов и ответов',
      defaultValue: 'single',
      options: [
        { label: 'Только один открытый ответ', value: 'single' },
        { label: 'Можно открыть несколько ответов', value: 'multiple' },
      ],
      admin: {
        description: 'Определяет, закрывается ли предыдущий ответ при открытии следующего.',
      },
    },
    {
      name: 'defaultActive',
      type: 'text',
      label: 'Первоначально открытый раздел',
      admin: {
        description: 'Идентификатор раздела из поля «Идентификатор ссылки».',
      },
    },
  ],
}
