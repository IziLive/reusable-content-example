import type { CollectionConfig } from 'payload'

import { authenticated } from '../access/authenticated'

export const Popups: CollectionConfig = {
  slug: 'popups',
  labels: { singular: 'Всплывающее окно', plural: 'Всплывающие окна' },
  admin: {
    useAsTitle: 'title',
    group: 'Контент',
    defaultColumns: ['title', 'status', 'trigger', 'updatedAt'],
    description: 'Управление всплывающими окнами сайта.',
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
      name: 'imageHeight',
      type: 'number',
      label: 'Высота изображения (%)',
      defaultValue: 40,
      min: 20,
      max: 80,
      admin: {
        condition: (_, siblingData) => Boolean(siblingData?.image) && siblingData?.imagePosition === 'top',
        description: 'Высота текстовой части автоматически занимает оставшуюся часть окна.',
      },
    },
    {
      name: 'imageWidth',
      type: 'number',
      label: 'Ширина изображения (%)',
      defaultValue: 40,
      min: 20,
      max: 80,
      admin: {
        condition: (_, siblingData) => Boolean(siblingData?.image) && ['left', 'right'].includes(siblingData?.imagePosition),
        description: 'Ширина текста автоматически занимает оставшуюся часть. На мобильных не применяется.',
      },
    },
    {
      name: 'pageMode',
      type: 'select',
      label: 'Где показывать',
      defaultValue: 'all',
      options: [
        { label: 'На всём сайте', value: 'all' },
        { label: 'Только на выбранных страницах', value: 'include' },
        { label: 'На всех, кроме выбранных страниц', value: 'exclude' },
      ],
    },
    {
      name: 'pages',
      type: 'relationship',
      relationTo: 'pages',
      hasMany: true,
      label: 'Выбрать страницы',
      admin: {
        condition: (_, siblingData) => siblingData?.pageMode === 'include' || siblingData?.pageMode === 'exclude',
        description: 'Если режим ограничен страницами, выберите хотя бы одну страницу.',
      },
    },
    {
      name: 'devices',
      type: 'select',
      label: 'Устройства',
      hasMany: true,
      defaultValue: ['desktop', 'tablet', 'mobile'],
      options: [
        { label: 'Компьютеры', value: 'desktop' },
        { label: 'Планшеты', value: 'tablet' },
        { label: 'Телефоны', value: 'mobile' },
      ],
      admin: { description: 'Оставьте все варианты, чтобы показывать окно на любых устройствах.' },
    },
    {
      name: 'priority',
      type: 'number',
      label: 'Приоритет',
      defaultValue: 0,
      min: -100,
      max: 100,
      admin: { description: 'Чем выше число, тем раньше окно выбирается среди подходящих окон.' },
    },
    {
      name: 'startAt',
      type: 'date',
      label: 'Начать показ',
      admin: {
        date: { pickerAppearance: 'dayAndTime' },
        description: 'Необязательно. До этой даты и времени окно не показывается.',
      },
    },
    {
      name: 'endAt',
      type: 'date',
      label: 'Завершить показ',
      admin: {
        date: { pickerAppearance: 'dayAndTime' },
        description: 'Необязательно. После этой даты и времени окно перестаёт показываться.',
      },
    },
    {
      name: 'trigger', type: 'select', label: 'Когда показывать', required: true, defaultValue: 'delay',
      options: [
        { label: 'При загрузке страницы', value: 'load' },
        { label: 'Через заданное время', value: 'delay' },
        { label: 'При намерении уйти (только ПК)', value: 'exitIntent' },
        { label: 'После прокрутки страницы', value: 'scroll' },
        { label: 'После бездействия', value: 'idle' },
        { label: 'По специальному триггеру', value: 'manual' },
      ],
    },
    {
      name: 'delaySeconds', type: 'number', label: 'Задержка показа (секунды)', min: 1, max: 3600, defaultValue: 5,
      admin: { condition: (_, siblingData) => siblingData?.trigger === 'delay' },
    },
    {
      name: 'manualTriggerKey',
      type: 'text',
      label: 'Идентификатор триггера',
      index: true,
      admin: {
        condition: (_, siblingData) => siblingData?.trigger === 'manual',
        description: 'Укажите уникальное значение латиницей, например subscribe или special-offer. Не используйте один идентификатор для разных окон. Для открытия окна добавьте этот атрибут кнопке: data-popup-trigger="subscribe".',
      },
    },
    {
      name: 'scrollPercent',
      type: 'number',
      label: 'Порог прокрутки (%)',
      min: 1,
      max: 100,
      defaultValue: 50,
      admin: {
        condition: (_, siblingData) => siblingData?.trigger === 'scroll',
        description: 'Окно появится, когда посетитель прокрутит указанную долю страницы.',
      },
    },
    {
      name: 'idleSeconds',
      type: 'number',
      label: 'Время бездействия (секунды)',
      min: 1,
      max: 3600,
      defaultValue: 30,
      admin: {
        condition: (_, siblingData) => siblingData?.trigger === 'idle',
        description: 'Отсчёт начинается заново после действий посетителя.',
      },
    },
    {
      name: 'frequency', type: 'select', label: 'Частота показа', required: true, defaultValue: 'session',
      options: [
        { label: 'Каждый раз', value: 'always' },
        { label: 'Один раз за сессию', value: 'session' },
        { label: 'Один раз в сутки', value: 'daily' },
      ],
    },
    {
      name: 'closeOnBackdrop',
      type: 'checkbox',
      label: 'Закрывать при нажатии вне окна',
      defaultValue: true,
      admin: { description: 'Если отключено, окно закрывается только кнопкой закрытия или действием кнопки.' },
    },
    {
      name: 'closeOnEscape',
      type: 'checkbox',
      label: 'Закрывать клавишей Esc',
      defaultValue: true,
    },
    {
      name: 'buttons',
      type: 'array',
      label: 'Кнопки и действия',
      minRows: 0,
      maxRows: 5,
      labels: { singular: 'кнопку', plural: 'кнопки' },
      fields: [
        { name: 'label', type: 'text', label: 'Текст кнопки', required: true, maxLength: 60 },
        {
          name: 'action',
          type: 'select',
          label: 'Действие',
          required: true,
          defaultValue: 'link',
          options: [
            { label: 'Перейти по ссылке', value: 'link' },
            { label: 'Закрыть окно', value: 'close' },
            { label: 'Открыть другое окно', value: 'openPopup' },
          ],
        },
        {
          name: 'url',
          type: 'text',
          label: 'Адрес перехода',
          admin: {
            condition: (_, siblingData) => siblingData?.action === 'link',
            description: 'Внутренний путь (например, /contacts) или полный внешний URL.',
          },
        },
        {
          name: 'targetPopup',
          type: 'relationship',
          relationTo: 'popups',
          label: 'Какое окно открыть',
          filterOptions: ({ id }) => (id ? { id: { not_equals: id } } : true),
          admin: {
            condition: (_, siblingData) => siblingData?.action === 'openPopup',
            description: 'Текущее окно нельзя выбрать в качестве цели.',
          },
        },
        {
          name: 'appearance',
          type: 'select',
          label: 'Вид кнопки',
          defaultValue: 'primary',
          options: [
            { label: 'Основная', value: 'primary' },
            { label: 'Второстепенная', value: 'secondary' },
          ],
        },
      ],
    },
    // Скрытые legacy-поля сохраняют совместимость со старыми записями.
    { name: 'buttonLabel', type: 'text', admin: { hidden: true } },
    { name: 'buttonUrl', type: 'text', admin: { hidden: true } },
  ],
  timestamps: true,
}
