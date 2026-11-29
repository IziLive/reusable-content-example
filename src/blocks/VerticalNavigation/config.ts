import type { Block, Field } from 'payload'

import { Content } from '@/blocks/Content/config'
import { FormBlock } from '@/blocks/FormBlock/config'
import { ReusableContent } from '@/blocks/ReusableContent/config'

const sectionContentBlocks: Block[] = [Content, FormBlock, ReusableContent]

const createSectionFields = (): Field[] => [
  {
    name: 'label',
    type: 'text',
    label: 'Название пункта',
    required: true,
  },
  {
    name: 'anchor',
    type: 'text',
    label: 'Идентификатор ссылки',
    required: true,
    admin: {
      description: 'Уникальный идентификатор для ссылки, например engine-cooling.',
    },
  },
  {
    name: 'content',
    type: 'blocks',
    label: 'Содержимое раздела',
    blocks: sectionContentBlocks,
    admin: {
      description: 'Содержимое, которое будет показано при выборе этого пункта.',
    },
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
      name: 'defaultActive',
      type: 'text',
      label: 'Первоначально открытый раздел',
      admin: {
        description: 'Идентификатор раздела из поля «Идентификатор ссылки».',
      },
    },
  ],
}
