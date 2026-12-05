import type { Block } from 'payload'

export const PollBlock: Block = {
  slug: 'poll',
  interfaceName: 'PollBlock',
  labels: { singular: 'Опрос', plural: 'Опросы' },
  fields: [
    {
      name: 'poll',
      type: 'relationship',
      relationTo: 'polls',
      required: true,
      label: 'Опрос',
    },
  ],
}
