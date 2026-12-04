import type { Block } from 'payload'

export const CommentsBlock: Block = {
  slug: 'comments',
  interfaceName: 'CommentsBlock',
  labels: {
    singular: 'Комментарии',
    plural: 'Комментарии',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      label: 'Заголовок',
      defaultValue: 'Комментарии',
    },
  ],
}
