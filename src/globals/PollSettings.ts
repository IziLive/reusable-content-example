import type { GlobalConfig } from 'payload'
import { authenticated } from '../access/authenticated'
import { pollAppearanceFields } from '../blocks/Poll/appearanceFields'

export const PollSettings: GlobalConfig = {
  slug: 'poll-settings',
  label: 'Оформление опросов',
  access: {
    read: () => true,
    update: authenticated,
  },
  fields: [
    {
      name: 'appearance',
      type: 'group',
      label: 'Оформление по умолчанию',
      admin: {
        description: 'Общие значения для всех опросов. Индивидуальные настройки в самом опросе имеют приоритет. Пустые поля используют стандартное оформление.',
      },
      fields: pollAppearanceFields,
    },
  ],
}
