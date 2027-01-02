import type { GlobalConfig } from 'payload'
import { revalidateTag } from 'next/cache'

export const CookieSettings: GlobalConfig = {
  slug: 'cookie-settings',
  label: 'Настройки cookie',
  admin: {
    group: 'Settings',
    description: 'Тексты, кнопки, размеры и поведение уведомления cookie.',
  },
  access: {
    read: () => true,
    update: ({ req: { user } }) => Boolean(user),
  },
  hooks: {
    afterChange: [
      ({ doc, req: { payload, context } }) => {
        if (!context.disableRevalidate) {
          revalidateTag('global_cookie-settings', 'max')
        }
        return doc
      },
    ],
  },
  fields: [
    {
      name: 'analyticsEnabled',
      label: 'Разрешить категорию «Аналитика»',
      type: 'checkbox',
      defaultValue: true,
    },
    {
      name: 'marketingEnabled',
      label: 'Разрешить категорию «Реклама»',
      type: 'checkbox',
      defaultValue: true,
    },
    {
      name: 'bannerTitle',
      label: 'Заголовок баннера',
      type: 'text',
      defaultValue: 'Мы используем файлы cookie',
      required: true,
    },
    {
      name: 'bannerDescription',
      label: 'Текст баннера',
      type: 'textarea',
      defaultValue: 'Продолжая пользоваться сайтом, вы соглашаетесь с использованием обязательных файлов cookie. Аналитические и рекламные cookie используются в соответствии с выбранными настройками.',
      required: true,
    },
    {
      name: 'bannerLinks',
      label: 'Ссылки в баннере',
      type: 'array',
      labels: { singular: 'Ссылка', plural: 'Ссылки' },
      fields: [
        { name: 'label', label: 'Название ссылки', type: 'text', required: true },
        {
          name: 'url',
          label: 'URL ссылки',
          type: 'text',
          required: true,
          admin: {
            description: 'Внутренний путь /privacy-policy или полный HTTPS-адрес.',
          },
        },
      ],
    },
    {
      name: 'bannerPosition',
      label: 'Вертикальное положение баннера',
      type: 'select',
      defaultValue: 'bottom',
      options: [
        { label: 'Снизу', value: 'bottom' },
        { label: 'Сверху', value: 'top' },
      ],
      required: true,
    },
    {
      name: 'bannerAlignment',
      label: 'Горизонтальное положение баннера',
      type: 'select',
      defaultValue: 'center',
      options: [
        { label: 'Слева', value: 'left' },
        { label: 'По центру', value: 'center' },
        { label: 'Справа', value: 'right' },
      ],
      required: true,
    },
    {
      name: 'bannerLayout',
      label: 'Компоновка cookie-плашки',
      type: 'select',
      defaultValue: 'vertical',
      options: [
        { label: 'Карточка: текст сверху, кнопки снизу', value: 'vertical' },
        { label: 'Горизонтальная: текст и кнопки рядом', value: 'horizontal' },
      ],
      required: true,
    },
    {
      name: 'bannerCardWidth',
      label: 'Ширина компактной карточки (px)',
      type: 'number',
      defaultValue: 400,
      min: 280,
      max: 700,
    },

    {
      type: 'collapsible',
      label: 'Размеры и геометрия cookie-плашки',
      admin: { initCollapsed: false },
      fields: [
        {
          name: 'bannerWidth',
          label: 'Ширина плашки (px)',
          type: 'number',
          defaultValue: 760,
          min: 320,
          max: 1400,
        },
        {
          name: 'bannerPadding',
          label: 'Внутренние отступы плашки (px)',
          type: 'number',
          defaultValue: 20,
          min: 8,
          max: 64,
        },
        {
          name: 'bannerRadius',
          label: 'Скругление углов плашки (px)',
          type: 'number',
          defaultValue: 12,
          min: 0,
          max: 40,
        },
        {
          name: 'bannerGap',
          label: 'Расстояние между текстом и кнопками (px)',
          type: 'number',
          defaultValue: 24,
          min: 0,
          max: 64,
        },
      ],
    },

    {
      type: 'collapsible',
      label: 'Включение и отключение кнопок',
      admin: { initCollapsed: false },
      fields: [
        {
          name: 'showAcceptAllButton',
          label: 'Показывать кнопку «Принять все»',
          type: 'checkbox',
          defaultValue: true,
        },
        {
          name: 'showConfigureButton',
          label: 'Показывать кнопку «Настроить»',
          type: 'checkbox',
          defaultValue: true,
        },
        {
          name: 'showSaveButton',
          label: 'Показывать кнопку «Сохранить выбор»',
          type: 'checkbox',
          defaultValue: true,
        },
        {
          name: 'showRejectButton',
          label: 'Показывать кнопку отказа',
          type: 'checkbox',
          defaultValue: true,
        },
        {
          name: 'showReopenButton',
          label: 'Показывать кнопку повторного открытия настроек',
          type: 'checkbox',
          defaultValue: true,
        },
        {
          name: 'showBannerCloseButton',
          label: 'Показывать крестик закрытия баннера',
          type: 'checkbox',
          defaultValue: true,
        },
        {
          name: 'showSettingsCloseButton',
          label: 'Показывать крестик закрытия окна настроек',
          type: 'checkbox',
          defaultValue: true,
        },
      ],
    },

    {
      type: 'collapsible',
      label: 'Тексты окна настроек',
      admin: { initCollapsed: false },
      fields: [
        {
          name: 'settingsTitle',
          label: 'Заголовок окна настроек',
          type: 'text',
          defaultValue: 'Настройки файлов cookie',
          required: true,
        },
        {
          name: 'settingsDescription',
          label: 'Описание окна настроек',
          type: 'textarea',
          defaultValue: 'Вы можете выбрать, какие категории cookie разрешить. Обязательные cookie необходимы для работы сайта и не отключаются.',
          required: true,
        },
        {
          name: 'necessaryLabel',
          label: 'Название обязательной категории',
          type: 'text',
          defaultValue: 'Обязательные',
          required: true,
        },
        {
          name: 'necessaryDescription',
          label: 'Описание обязательной категории',
          type: 'text',
          defaultValue: 'Работа сайта и безопасность',
          required: true,
        },
        {
          name: 'analyticsLabel',
          label: 'Название категории аналитики',
          type: 'text',
          defaultValue: 'Аналитика',
          required: true,
        },
        {
          name: 'analyticsDescription',
          label: 'Описание категории аналитики',
          type: 'text',
          defaultValue: 'Яндекс Метрика и Google Analytics',
          required: true,
        },
        {
          name: 'marketingLabel',
          label: 'Название рекламной категории',
          type: 'text',
          defaultValue: 'Реклама',
          required: true,
        },
        {
          name: 'marketingDescription',
          label: 'Описание рекламной категории',
          type: 'textarea',
          defaultValue: 'Персонализация и отслеживание рекламы. При отказе обычная неперсонализированная реклама может показываться.',
          required: true,
        },
      ],
    },

    {
      type: 'collapsible',
      label: 'Тексты кнопок',
      admin: { initCollapsed: true },
      fields: [
        {
          name: 'acceptAllLabel',
          label: 'Кнопка «Принять все»',
          type: 'text',
          defaultValue: 'Принять все',
          required: true,
        },
        {
          name: 'configureLabel',
          label: 'Кнопка настройки',
          type: 'text',
          defaultValue: 'Настроить',
          required: true,
        },
        {
          name: 'saveLabel',
          label: 'Кнопка сохранения',
          type: 'text',
          defaultValue: 'Сохранить выбор',
          required: true,
        },
        {
          name: 'rejectLabel',
          label: 'Кнопка отказа',
          type: 'text',
          defaultValue: 'Отклонить необязательные',
          required: true,
        },
        {
          name: 'reopenLabel',
          label: 'Кнопка повторного открытия настроек',
          type: 'text',
          defaultValue: 'Настройки cookie',
          required: true,
        },
      ],
    },

    {
      type: 'collapsible',
      label: 'Размеры текста (px)',
      admin: {
        initCollapsed: false,
        description: 'Размер каждого элемента можно менять независимо. Оставьте значение по умолчанию или укажите собственное.',
      },
      fields: [
        {
          name: 'bannerTitleSize',
          label: 'Заголовок баннера',
          type: 'number',
          defaultValue: 16,
          min: 10,
          max: 40,
        },
        {
          name: 'bannerTextSize',
          label: 'Основной текст баннера',
          type: 'number',
          defaultValue: 14,
          min: 10,
          max: 30,
        },
        {
          name: 'bannerLinkSize',
          label: 'Ссылки в баннере',
          type: 'number',
          defaultValue: 14,
          min: 10,
          max: 30,
        },
        {
          name: 'settingsTitleSize',
          label: 'Заголовок окна настроек',
          type: 'number',
          defaultValue: 22,
          min: 12,
          max: 40,
        },
        {
          name: 'settingsDescriptionSize',
          label: 'Описание окна настроек',
          type: 'number',
          defaultValue: 14,
          min: 10,
          max: 30,
        },
        {
          name: 'categoryTitleSize',
          label: 'Названия категорий',
          type: 'number',
          defaultValue: 15,
          min: 10,
          max: 30,
        },
        {
          name: 'categoryDescriptionSize',
          label: 'Описания категорий',
          type: 'number',
          defaultValue: 13,
          min: 10,
          max: 28,
        },
        {
          name: 'buttonTextSize',
          label: 'Текст основных кнопок',
          type: 'number',
          defaultValue: 14,
          min: 10,
          max: 24,
        },
        {
          name: 'reopenTextSize',
          label: 'Текст кнопки повторного открытия',
          type: 'number',
          defaultValue: 13,
          min: 10,
          max: 24,
        },
      ],
    },

    {
      type: 'collapsible',
      label: 'Размеры окна настроек',
      admin: { initCollapsed: false },
      fields: [
        {
          name: 'dialogWidth',
          label: 'Ширина окна (px)',
          type: 'number',
          defaultValue: 520,
          min: 280,
          max: 1000,
        },
        {
          name: 'dialogMaxHeight',
          label: 'Максимальная высота окна (px)',
          type: 'number',
          defaultValue: 720,
          min: 300,
          max: 1200,
        },
        {
          name: 'dialogPadding',
          label: 'Внутренний отступ окна (px)',
          type: 'number',
          defaultValue: 24,
          min: 8,
          max: 64,
        },
        {
          name: 'dialogRadius',
          label: 'Скругление углов окна (px)',
          type: 'number',
          defaultValue: 12,
          min: 0,
          max: 40,
        },
      ],
    },
  ],
}
