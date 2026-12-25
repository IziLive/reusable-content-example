import type { GlobalConfig } from 'payload'

import { authenticated } from '@/access/authenticated'
import { revalidateSiteIdentity } from './hooks/revalidateSiteIdentity'

const dimensionField = (name: string, label: string, defaultValue: number) => ({
  name,
  type: 'number' as const,
  label,
  defaultValue,
  min: 1,
  max: 1000,
  admin: {
    description: 'Размер ограничивающего блока в пикселях. Изображение сохраняет пропорции.',
    step: 1,
  },
  validate: (value: unknown) =>
    value === null || value === undefined ||
    (typeof value === 'number' && Number.isSafeInteger(value) && value >= 1 && value <= 1000)
      ? true
      : 'Укажите целое число от 1 до 1000.',
})

export const SiteIdentity: GlobalConfig = {
  slug: 'site-identity',
  label: 'Идентификация сайта',
  access: {
    read: () => true,
    update: authenticated,
  },
  admin: {
    group: 'Settings',
    description: 'Логотипы сайта и фавикон.',
  },
  fields: [
    {
      name: 'header',
      type: 'group',
      label: 'Логотип шапки',
      fields: [
        {
          name: 'logo',
          type: 'relationship',
          relationTo: 'site-assets',
          label: 'Файл логотипа',
          admin: {
            description: 'SVG, PNG, JPEG или WebP. Если файл не выбран, используется текущий логотип сайта.',
          },
        },
        dimensionField('width', 'Ширина (px)', 150),
        dimensionField('height', 'Высота (px)', 34),
      ],
    },
    {
      name: 'footer',
      type: 'group',
      label: 'Логотип подвала',
      fields: [
        {
          name: 'logo',
          type: 'relationship',
          relationTo: 'site-assets',
          label: 'Файл логотипа',
          admin: {
            description: 'Можно выбрать отдельный файл. Если файл не выбран, используется текущий логотип сайта.',
          },
        },
        dimensionField('width', 'Ширина (px)', 150),
        dimensionField('height', 'Высота (px)', 34),
      ],
    },
    {
      name: 'favicon',
      type: 'relationship',
      relationTo: 'site-assets',
      label: 'Фавикон',
      admin: {
        description: 'Поддерживаются SVG, PNG и ICO. Если файл не выбран, используются текущие favicon.ico и favicon.svg.',
      },
    },
  ],
  hooks: {
    afterChange: [revalidateSiteIdentity],
  },
}
