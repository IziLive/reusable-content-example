import type { Block } from 'payload'

export const RelatedMaterials: Block = {
  slug: 'relatedMaterials',
  interfaceName: 'RelatedMaterialsBlock',
  labels: {
    singular: 'Related content',
    plural: 'Related content',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      label: 'Heading блока',
      defaultValue: 'Похожие материалы',
    },
    {
      name: 'limit',
      type: 'number',
      label: 'Number of items',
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
      label: 'Prioritized items',
      admin: {
        description:
          'Selected items appear first. Any remaining slots are filled automatically with published pages from shared categories.',
      },
    },
  ],
}
