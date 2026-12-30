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
    label: 'Item type',
    defaultValue: 'link',
    options: [
      { label: 'Link / section', value: 'link' },
      { label: 'Question / answer', value: 'faq' },
    ],
  },
  {
    name: 'label',
    type: 'text',
    label: 'Item title / question',
    required: true,
  },
  {
    name: 'anchor',
    type: 'text',
    label: 'Anchor ID',
    required: false,
    admin: {
      condition: (_, siblingData) => siblingData?.type !== 'faq',
      description: 'A unique anchor ID, for example engine-cooling.',
    },
    validate: (
      value: Parameters<NonNullable<Extract<Field, { type: 'text' }>['validate']>>[0],
      options: Parameters<NonNullable<Extract<Field, { type: 'text' }>['validate']>>[1],
    ) => {
      const siblingData = options.siblingData as { type?: string | null } | undefined
      if (siblingData?.type === 'faq') return true
      return typeof value === 'string' && value.trim().length > 0
        ? true
        : 'Enter an anchor ID.'
    },
  },
  {
    name: 'content',
    type: 'blocks',
    label: 'Section content',
    blocks: sectionContentBlocks,
    admin: {
      condition: (_, siblingData) => siblingData?.type !== 'faq',
      description: 'Content displayed when this item is selected.',
    },
  },
  {
    name: 'answer',
    type: 'richText',
    label: 'Answer',
    admin: {
      condition: (_, siblingData) => siblingData?.type === 'faq',
      description: 'Formatted answer. Images, links, tables, and text formatting are supported.',
    },
    editor: lexicalEditor({
      features: ({ defaultFeatures, rootFeatures }) => [
        ...defaultFeatures,
        ...rootFeatures,
        TextStateFeature({ state: richTextStyleConfig }),
        RelationshipFeature({ enabledCollections: ['pages', 'categories'] }),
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
    singular: 'Vertical navigation',
    plural: 'Vertical navigation',
  },
  fields: [
    {
      name: 'items',
      type: 'array',
      label: 'Menu sections',
      minRows: 1,
      fields: [
        ...createSectionFields(),
        {
          name: 'children',
          type: 'array',
          label: 'Nested items',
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
      label: 'Question and answer behavior',
      defaultValue: 'single',
      options: [
        { label: 'Only one answer open at a time', value: 'single' },
        { label: 'Multiple answers can be open', value: 'multiple' },
      ],
      admin: {
        description: 'Determines whether the previously opened answer closes when another answer is opened.',
      },
    },
    {
      name: 'defaultActive',
      type: 'text',
      label: 'Initially open section',
      admin: {
        description: 'The section ID from the Anchor ID field.',
      },
    },
  ],
}
