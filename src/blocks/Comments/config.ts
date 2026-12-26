import type { Block } from 'payload'

export const CommentsBlock: Block = {
  slug: 'comments',
  interfaceName: 'CommentsBlock',
  labels: {
    singular: 'Comments',
    plural: 'Comments',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      label: 'Heading',
      defaultValue: 'Комментарии',
    },
  ],
}
