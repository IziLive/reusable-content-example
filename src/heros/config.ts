import type { Field } from 'payload'

import {
  FixedToolbarFeature,
  HeadingFeature,
  InlineToolbarFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'

import { linkGroup } from '@/fields/linkGroup'

export const hero: Field = {
  name: 'hero',
  type: 'group',
  fields: [
    {
      name: 'type',
      type: 'select',
      defaultValue: 'lowImpact',
      label: 'Type',
      options: [
        { label: 'None', value: 'none' },
        { label: 'High Impact', value: 'highImpact' },
        { label: 'Medium Impact', value: 'mediumImpact' },
        { label: 'Low Impact', value: 'lowImpact' },
      ],
      required: true,
    },
    {
      name: 'richText',
      type: 'richText',
      editor: lexicalEditor({
        features: ({ rootFeatures }) => {
          return [
            ...rootFeatures,
            HeadingFeature({ enabledHeadingSizes: ['h1', 'h2', 'h3', 'h4'] }),
            FixedToolbarFeature(),
            InlineToolbarFeature(),
          ]
        },
      }),
      label: false,
    },
    linkGroup({
      overrides: {
        maxRows: 2,
      },
    }),
    {
      name: 'media',
      type: 'upload',
      admin: {
        condition: (_, { type } = {}) => ['highImpact', 'mediumImpact'].includes(type),
      },
      relationTo: 'media',
      required: true,
    },
    {
      name: 'highImpactTextColor',
      type: 'select',
      label: 'Цвет текста и навигации (High Impact)',
      defaultValue: 'light',
      options: [
        { label: 'Светлый (белый)', value: 'light' },
        { label: 'Тёмный', value: 'dark' },
      ],
      admin: {
        condition: (_, siblingData) => siblingData?.type === 'highImpact',
        description: 'Влияет на текст Hero, меню, поиск, иконки и логотип.',
      },
    },
    {
      name: 'highImpactOverlay',
      type: 'select',
      label: 'Подложка изображения (High Impact)',
      defaultValue: 'none',
      options: [
        { label: 'Выключена', value: 'none' },
        { label: 'Градиент сверху вниз', value: 'gradient' },
        { label: 'Сплошная', value: 'solid' },
      ],
      admin: {
        condition: (_, siblingData) => siblingData?.type === 'highImpact',
      },
    },
    {
      name: 'highImpactOverlayOpacity',
      type: 'number',
      label: 'Прозрачность подложки (%)',
      defaultValue: 35,
      min: 0,
      max: 80,
      admin: {
        step: 5,
        condition: (_, siblingData) =>
          siblingData?.type === 'highImpact' && siblingData?.highImpactOverlay !== 'none',
        description: '0 — прозрачная, 80 — наиболее плотная подложка.',
      },
    },
  ],
  label: false,
}
