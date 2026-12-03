import type { Block } from 'payload'

export const RelatedMaterials: Block = {
  slug: 'relatedMaterials',
  interfaceName: 'RelatedMaterialsBlock',
  labels: {
    singular: 'Похожие материалы',
    plural: 'Похожие материалы',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      label: 'Заголовок блока',
      defaultValue: 'Похожие материалы',
    },
    {
      name: 'limit',
      type: 'number',
      label: 'Количество материалов',
      min: 1,
      max: 12,
      defaultValue: 4,
      required: true,
    },
    {
      name: 'showImage',
      type: 'checkbox',
      label: 'Show image',
      defaultValue: true,
    },
    {
      name: 'showDescription',
      type: 'checkbox',
      label: 'Show description',
      defaultValue: true,
    },
    {
      name: 'manualPages',
      type: 'relationship',
      relationTo: 'pages',
      hasMany: true,
      label: 'Материалы для показа в первую очередь',
      admin: {
        description:
          'Выбранные материалы будут показаны первыми. Оставшиеся места автоматически заполнятся опубликованными страницами из общих категорий.',
      },
    },
  ],
}
