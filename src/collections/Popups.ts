import type { CollectionConfig } from 'payload'

import { authenticated } from '../access/authenticated'

export const Popups: CollectionConfig = {
  slug: 'popups',
  labels: { singular: 'Всплывающее окно', plural: 'Всплывающие окна' },
  admin: {
    useAsTitle: 'title',
    group: 'Контент',
    defaultColumns: ['title', 'status', 'trigger', 'updatedAt'],
    description: 'Управление всплывающими окнами сайта. На первом этапе доступны показ при загрузке, с задержкой и при намерении уйти со страницы.',
  },
  access: {
    create: authenticated,
    read: ({ req }) => req.user ? true : { status: { equals: 'published' }, enabled: { equals: true } },
    update: authenticated,
    delete: authenticated,
  },
  fields: [
    { name: 'title', type: 'text', label: 'Название в админке', required: true },
    { name: 'enabled', type: 'checkbox', label: 'Включено', defaultValue: false, admin: { position: 'sidebar' } },
    {
      name: 'status', type: 'select', label: 'Статус', required: true, defaultValue: 'draft', index: true,
      options: [{ label: 'Черновик', value: 'draft' }, { label: 'Опубликовано', value: 'published' }],
      admin: { position: 'sidebar' },
    },
    { name: 'heading', type: 'text', label: 'Заголовок окна', required: true, maxLength: 160 },
    { name: 'message', type: 'textarea', label: 'Текст', maxLength: 2000 },
    { name: 'image', type: 'upload', relationTo: 'media', label: 'Изображение' },
    {
      name: 'imagePosition',
      type: 'select',
      label: 'Расположение изображения',
      defaultValue: 'top',
      options: [
        { label: 'Сверху', value: 'top' },
        { label: 'Слева от текста', value: 'left' },
        { label: 'Справа от текста', value: 'right' },
      ],
      admin: {
        condition: (_, siblingData) => Boolean(siblingData?.image),
        description: 'На мобильных устройствах изображение располагается над текстом.',
      },
    },
    {
      name: 'trigger', type: 'select', label: 'Когда показывать', required: true, defaultValue: 'delay',
      options: [
        { label: 'При загрузке страницы', value: 'load' },
        { label: 'Через заданное время', value: 'delay' },
        { label: 'При намерении уйти (только ПК)', value: 'exitIntent' },
        { label: 'По специальному триггеру', value: 'manual' },
      ],
    },
    {
      name: 'delaySeconds', type: 'number', label: 'Задержка показа (секунды)', min: 1, max: 3600, defaultValue: 5,
      admin: { condition: (_, siblingData) => siblingData?.trigger === 'delay' },
    },
    {
      name: 'frequency', type: 'select', label: 'Частота показа', required: true, defaultValue: 'session',
      options: [
        { label: 'Каждый раз', value: 'always' },
        { label: 'Один раз за сессию', value: 'session' },
        { label: 'Один раз в сутки', value: 'daily' },
      ],
    },
    { name: 'buttonLabel', type: 'text', label: 'Текст кнопки', maxLength: 60 },
    { name: 'buttonUrl', type: 'text', label: 'Адрес перехода', admin: { description: 'Внутренний путь (например, /contacts) или полный внешний URL. Оставьте пустым, если кнопка не нужна.' } },
    { name: 'closeLabel', type: 'text', label: 'Текст кнопки закрытия', defaultValue: 'Закрыть', maxLength: 40 },
  ],
  timestamps: true,
}
