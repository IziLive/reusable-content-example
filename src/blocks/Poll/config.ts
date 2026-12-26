import type { Block } from 'payload'

export const PollBlock: Block = {
  slug: 'poll',
  interfaceName: 'PollBlock',
  labels: { singular: 'Poll', plural: 'Pollы' },
  fields: [
    {
      name: 'poll',
      type: 'relationship',
      relationTo: 'polls',
      required: true,
      label: 'Poll',
    },
  ],
}
