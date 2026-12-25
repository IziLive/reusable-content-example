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
    description: 'Максимальное значение в пикселях. Изображение сохраняет исходные пропорции.',
    step: 1,
  },
  validate: (value: unknown) =>
    value === null || value === undefined ||
    (typeof value === 'number' && Number.isSafeInteger(value) && value >= 1 && value <= 1000)
      ? true
      : 'Укажите целое число от 1 до 1000.',
})

const logoFields = (mobileWidth: number) => [
  {
    name: 'logo',
    type: 'relationship' as const,
    relationTo: 'site-assets' as const,
    label: 'Ранее загруженный логотип',
    admin: {
      description: 'Совместимость с логотипами, загруженными до перехода на общую медиатеку.',
    },
  },
  {
    name: 'mediaLogo',
    type: 'relationship' as const,
    relationTo: 'media' as const,
    label: 'Логотип из общей медиатеки',
    admin: {
      description: 'Выберите SVG, PNG, JPEG или WebP из общей медиатеки. Этот файл имеет приоритет над ранее загруженным логотипом.',
    },
  },
  dimensionField('width', 'Максимальная ширина на ПК (px)', 150),
  dimensionField('mobileWidth', 'Максимальная ширина на телефоне (px)', mobileWidth),
  dimensionField('height', 'Максимальная высота (px)', 34),
]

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
      fields: logoFields(110),
    },
    {
      name: 'footer',
      type: 'group',
      label: 'Логотип подвала',
      fields: logoFields(120),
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
