import type { Block } from 'payload'

import { TooltipFeature } from '@/features/Tooltip/feature.server'
import { richTextStyleConfig } from '@/fields/richTextStyleConfig'

import {
  AlignFeature,
  BlocksFeature,
  TableFeature,
  TextStateFeature,
  FixedToolbarFeature,
  HeadingFeature,
  InlineToolbarFeature,
  UploadFeature,
  RelationshipFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'

const InfoCallout: Block = {
  slug: 'infoCallout',
  labels: {
    singular: 'Информационный блок',
    plural: 'Информационные блоки',
  },
  fields: [
    {
      name: 'preset',
      type: 'select',
      label: 'Готовое оформление',
      defaultValue: 'blue',
      options: [
        { label: 'Голубое', value: 'blue' },
        { label: 'Жёлтое', value: 'amber' },
        { label: 'Зелёное', value: 'green' },
        { label: 'Красное', value: 'rose' },
        { label: 'Нейтральное', value: 'neutral' },
        { label: 'Своё оформление', value: 'custom' },
      ],
    },
    {
      name: 'icon',
      type: 'select',
      label: 'Иконка',
      defaultValue: 'lightbulb',
      options: [
        { label: 'Лампочка', value: 'lightbulb' },
        { label: 'Информация', value: 'info' },
        { label: 'Предупреждение', value: 'alert' },
        { label: 'Галочка', value: 'check' },
        { label: 'Крестик', value: 'x' },
        { label: 'Звезда', value: 'star' },
        { label: 'Колокольчик', value: 'bell' },
        { label: 'Книга', value: 'book' },
        { label: 'Защита', value: 'shield' },
        { label: 'Молния', value: 'zap' },
        { label: 'Сердце', value: 'heart' },
        { label: 'Вопрос', value: 'help' },
        { label: 'Без иконки', value: 'none' },
      ],
    },
    {
      name: 'iconColor',
      type: 'text',
      label: 'Цвет иконки',
      admin: {
        placeholder: '#2563eb',
        description: 'Необязательно. HEX-код, например #2563eb.',
      },
    },
    {
      name: 'iconSize',
      type: 'select',
      label: 'Размер иконки',
      defaultValue: '24',
      options: [
        { label: 'Маленькая', value: '18' },
        { label: 'Обычная', value: '24' },
        { label: 'Большая', value: '30' },
        { label: 'Крупная', value: '36' },
      ],
    },
    {
      name: 'backgroundColor',
      type: 'text',
      label: 'Цвет фона',
      admin: {
        placeholder: '#eff6ff',
        description: 'Необязательно. HEX-код, например #eff6ff.',
      },
    },
    {
      name: 'borderColor',
      type: 'text',
      label: 'Цвет рамки',
      admin: {
        placeholder: '#bfdbfe',
        description: 'Необязательно. HEX-код, например #bfdbfe.',
      },
    },
    {
      name: 'accentColor',
      type: 'text',
      label: 'Цвет боковой полосы',
      admin: {
        placeholder: '#2563eb',
        description: 'Необязательно. HEX-код, например #2563eb.',
      },
    },
    {
      name: 'borderWidth',
      type: 'number',
      label: 'Толщина рамки',
      min: 0,
      max: 8,
      defaultValue: 1,
      admin: {
        description: 'В пикселях. Значение 0 отключает внешнюю рамку, боковая полоса остаётся.',
      },
    },
    {
      name: 'accentWidth',
      type: 'number',
      label: 'Толщина боковой полосы',
      min: 2,
      max: 12,
      defaultValue: 4,
      admin: {
        description: 'В пикселях. Не зависит от толщины внешней рамки.',
      },
    },
    {
      name: 'borderStyle',
      type: 'select',
      label: 'Стиль рамки',
      defaultValue: 'solid',
      options: [
        { label: 'Сплошная', value: 'solid' },
        { label: 'Пунктирная', value: 'dashed' },
        { label: 'Точечная', value: 'dotted' },
      ],
    },
    {
      name: 'accentStyle',
      type: 'select',
      label: 'Стиль боковой полосы',
      defaultValue: 'solid',
      options: [
        { label: 'Сплошная', value: 'solid' },
        { label: 'Градиент', value: 'gradient' },
        { label: 'Полосатая', value: 'striped' },
      ],
    },
    {
      name: 'radius',
      type: 'number',
      label: 'Скругление углов',
      min: 0,
      max: 32,
      defaultValue: 8,
      admin: {
        description: 'В пикселях.',
      },
    },
    {
      name: 'title',
      type: 'text',
      label: 'Заголовок',
    },
    {
      name: 'content',
      type: 'textarea',
      label: 'Текст сообщения',
      required: true,
      admin: {
        rows: 4,
      },
    },
  ],
}

const ImageText: Block = {
  slug: 'imageText',
  labels: {
    singular: 'Изображение и текст',
    plural: 'Изображения и текст',
  },
  fields: [
    {
      name: 'image',
      type: 'upload',
      relationTo: 'media',
      required: true,
      label: 'Изображение',
    },
    {
      name: 'position',
      type: 'select',
      label: 'Расположение изображения',
      defaultValue: 'left',
      options: [
        { label: 'Слева', value: 'left' },
        { label: 'Справа', value: 'right' },
      ],
    },
    {
      name: 'imageWidth',
      type: 'select',
      label: 'Ширина изображения',
      defaultValue: '40',
      options: [
        { label: 'Одна треть', value: '33' },
        { label: '40%', value: '40' },
        { label: 'Половина', value: '50' },
      ],
    },
    {
      name: 'text',
      type: 'richText',
      label: 'Текст рядом с изображением',
      required: true,
      editor: lexicalEditor({
        features: ({ defaultFeatures, rootFeatures }) => [
          ...defaultFeatures,
          ...rootFeatures,
          FixedToolbarFeature(),
          InlineToolbarFeature(),
        ],
      }),
    },
  ],
}

const ContentButton: Block = {
  slug: 'contentButton',
  labels: { singular: 'Кнопка', plural: 'Кнопки' },
  fields: [
    { name: 'label', type: 'text', label: 'Текст кнопки', required: true, maxLength: 80 },
    {
      name: 'action',
      type: 'select',
      label: 'Действие',
      defaultValue: 'link',
      required: true,
      options: [
        { label: 'Перейти по ссылке', value: 'link' },
        { label: 'Открыть всплывающее окно', value: 'popup' },
      ],
    },
    {
      name: 'url',
      type: 'text',
      label: 'Адрес ссылки',
      admin: {
        condition: (_, siblingData) => siblingData?.action === 'link',
        description: 'Внутренний путь, например /contacts, или полный внешний адрес.',
      },
    },
    {
      name: 'popup',
      type: 'relationship',
      relationTo: 'popups',
      label: 'Всплывающее окно',
      admin: { condition: (_, siblingData) => siblingData?.action === 'popup' },
      filterOptions: () => ({ status: { equals: 'published' }, enabled: { equals: true } }),
    },
    {
      name: 'appearance',
      type: 'select',
      label: 'Оформление',
      defaultValue: 'primary',
      options: [
        { label: 'Основная', value: 'primary' },
        { label: 'Второстепенная', value: 'secondary' },
      ],
    },
  ],
}

const HTMLCode: Block = {
  slug: 'htmlCode',
  labels: {
    singular: 'HTML-код',
    plural: 'HTML-код',
  },
  fields: [
    {
      name: 'html',
      type: 'textarea',
      label: 'HTML-код',
      required: true,
      admin: {
        rows: 16,
        description:
          'HTML отображается в изолированном адаптивном окне. Высота подстраивается автоматически. Скрипты пользовательского HTML не выполняются; цвета и шрифты по умолчанию наследуются от темы сайта. Явно заданные стили сохраняются.',
      },
    },
  ],
}

export const Content: Block = {
  slug: 'content',
  interfaceName: 'ContentBlock',
  fields: [
    {
      name: 'protection',
      type: 'group',
      label: 'Защита этого блока',
      admin: {
        description: 'Наследует настройки материала или задаёт исключение для этого блока.',
      },
      fields: [
        {
          name: 'mode',
          type: 'select',
          label: 'Режим',
          defaultValue: 'inherit',
          options: [
            { label: 'Наследовать настройки материала', value: 'inherit' },
            { label: 'Индивидуальные настройки', value: 'custom' },
            { label: 'Отключить защиту для блока', value: 'disabled' },
          ],
        },
        {
          name: 'textMode',
          type: 'select',
          label: 'Копирование текста',
          defaultValue: 'allow',
          options: [
            { label: 'Разрешить копирование', value: 'allow' },
            { label: 'Запретить обычное копирование', value: 'block' },
            { label: 'Копировать со ссылкой на источник', value: 'append-source' },
          ],
          admin: { condition: (_, siblingData) => siblingData?.mode === 'custom' },
        },
        {
          name: 'disableTextSelection',
          type: 'checkbox',
          label: 'Запретить выделение текста',
          defaultValue: false,
          admin: { condition: (_, siblingData) => siblingData?.mode === 'custom' },
        },
        {
          name: 'blockContextMenu',
          type: 'checkbox',
          label: 'Блокировать контекстное меню',
          defaultValue: false,
          admin: { condition: (_, siblingData) => siblingData?.mode === 'custom' },
        },
        {
          name: 'protectImages',
          type: 'checkbox',
          label: 'Защищать изображения в этом блоке',
          defaultValue: false,
          admin: { condition: (_, siblingData) => siblingData?.mode === 'custom' },
        },
        {
          name: 'preventImageDrag',
          type: 'checkbox',
          label: 'Запретить перетаскивание изображений',
          defaultValue: true,
          admin: {
            condition: (_, siblingData) =>
              siblingData?.mode === 'custom' && siblingData?.protectImages === true,
          },
        },
        {
          name: 'blockImageContextMenu',
          type: 'checkbox',
          label: 'Блокировать меню изображений',
          defaultValue: true,
          admin: {
            condition: (_, siblingData) =>
              siblingData?.mode === 'custom' && siblingData?.protectImages === true,
          },
        },
      ],
    },
    {
      name: 'richText',
      type: 'richText',
      editor: lexicalEditor({
        features: ({ defaultFeatures, rootFeatures }) => {
          return [
            ...defaultFeatures,
            ...rootFeatures,
            TextStateFeature({ state: richTextStyleConfig }),
            RelationshipFeature(),
            TooltipFeature(),
            AlignFeature(),
            HeadingFeature({ enabledHeadingSizes: ['h2', 'h3', 'h4'] }),
            BlocksFeature({
              blocks: [InfoCallout, ImageText, ContentButton, HTMLCode],
            }),
            FixedToolbarFeature(),
            InlineToolbarFeature(),
            TableFeature(),
            UploadFeature({
              enabledCollections: ['media'],
              collections: {
                media: {
                  fields: [
                    {
                      name: 'alt',
                      type: 'text',
                    },
                    {
                      name: 'caption',
                      type: 'text',
                    },
                  ],
                },
              },
            }),
          ]
        },
      }),
      label: false,
    },
  ],
}
