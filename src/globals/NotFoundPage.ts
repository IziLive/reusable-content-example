import type { GlobalConfig } from 'payload'
import { revalidateTag } from 'next/cache'
import { defaultLexical } from '@/fields/defaultLexical'

export const NotFoundPage: GlobalConfig = {
  slug: 'not-found-page',
  label: 'Страница 404',
  admin: {
    group: 'Settings',
    description: 'Настройка оформления страницы для несуществующих адресов сайта.',
  },
  access: {
    read: () => true,
    update: ({ req: { user } }) => Boolean(user),
  },
  hooks: {
    afterChange: [
      ({ doc, req: { payload, context } }) => {
        if (!context.disableRevalidate) {
          payload.logger.info('Revalidating 404 page')
          revalidateTag('global_not-found-page', 'max')
        }
        return doc
      },
    ],
  },
  fields: [
    {
      name: 'errorCode',
      label: 'Код ошибки',
      type: 'text',
      defaultValue: '404',
      required: true,
    },
    {
      name: 'title',
      label: 'Заголовок',
      type: 'text',
      defaultValue: 'Страница не найдена',
      required: true,
    },
    {
      name: 'description',
      label: 'Описание',
      type: 'textarea',
      defaultValue: 'Возможно, страница была перемещена или адрес указан неверно.',
    },
    {
      name: 'backgroundImage',
      label: 'Фоновое изображение',
      type: 'upload',
      relationTo: 'media',
      admin: {
        description: 'Изображение будет использоваться как фон всей области оформления 404.',
      },
    },
    {
      name: 'backgroundPosition',
      label: 'Положение фонового изображения',
      type: 'select',
      defaultValue: 'center',
      options: [
        { label: 'По центру', value: 'center' },
        { label: 'Сверху по центру', value: 'center top' },
        { label: 'Снизу по центру', value: 'center bottom' },
        { label: 'Слева по центру', value: 'left center' },
        { label: 'Справа по центру', value: 'right center' },
      ],
    },
    {
      name: 'overlayOpacity',
      label: 'Затемнение фонового изображения (%)',
      type: 'number',
      min: 0,
      max: 90,
      defaultValue: 45,
      admin: {
        step: 5,
      },
    },
    {
      name: 'sectionHeight',
      label: 'Высота области оформления',
      type: 'select',
      defaultValue: '70vh',
      options: [
        { label: '60% высоты экрана', value: '60vh' },
        { label: '70% высоты экрана', value: '70vh' },
        { label: '80% высоты экрана', value: '80vh' },
        { label: 'Весь экран', value: '100vh' },
      ],
    },
    {
      name: 'buttonLabel',
      label: 'Текст кнопки',
      type: 'text',
      defaultValue: 'Вернуться на главную',
    },
    {
      name: 'buttonLink',
      label: 'Ссылка кнопки',
      type: 'text',
      defaultValue: '/',
      required: true,
    },
    {
      name: 'content',
      label: 'Дополнительное содержимое',
      type: 'richText',
      editor: defaultLexical,
    },
  ],
}
