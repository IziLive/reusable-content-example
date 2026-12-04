import type { CollectionConfig } from 'payload'

import { authenticated } from '../access/authenticated'

export const Comments: CollectionConfig = {
  slug: 'comments',
  admin: {
    useAsTitle: 'authorName',
    defaultColumns: ['authorName', 'body', 'page', 'parent', 'status', 'moderationReason', 'createdAt'],
    listSearchableFields: ['authorName', 'body'],
    group: 'Обратная связь',
    description: 'Очередь комментариев: используйте фильтр по статусу «На проверке», чтобы открыть сообщения для модерации. В списке видны текст, страница, родительский комментарий и причина автоматического решения. Email доступен только администраторам.',
  },
  access: {
    read: ({ req }) =>
      req.user ? true : { status: { equals: 'published' } },
    create: () => false,
    update: authenticated,
    delete: authenticated,
  },
  fields: [
    {
      name: 'page',
      type: 'relationship',
      label: 'Страница',
      relationTo: 'pages',
      required: true,
      index: true,
    },
    {
      name: 'parent',
      type: 'relationship',
      label: 'Ответ на комментарий',
      relationTo: 'comments',
      admin: {
        description: 'Родительский комментарий, если это ответ.',
        components: {
          Cell: '@/components/Comments/ParentCell',
        },
      },
    },
    {
      name: 'authorName',
      type: 'text',
      label: 'Имя или псевдоним',
      required: true,
      maxLength: 60,
    },
    {
      name: 'email',
      type: 'email',
      label: 'Email (приватный)',
      access: {
        read: ({ req }) => Boolean(req.user),
      },
      admin: {
        description: 'Необязателен. Не показывается посетителям сайта.',
      },
    },
    {
      name: 'body',
      type: 'textarea',
      label: 'Текст комментария',
      required: true,
      maxLength: 2000,
    },
    {
      name: 'moderationReason',
      type: 'text',
      label: 'Причина решения модерации',
      admin: {
        readOnly: true,
        description: 'Заполняется автоматически при отправке комментария.',
        components: {
          Cell: '@/components/Comments/ModerationReasonCell',
        },
      },
    },
    {
      name: 'status',
      type: 'select',
      label: 'Статус',
      required: true,
      defaultValue: 'pending',
      options: [
        { label: 'Опубликован', value: 'published' },
        { label: 'На проверке', value: 'pending' },
        { label: 'Отклонён', value: 'rejected' },
        { label: 'Удалён', value: 'removed' },
      ],
      index: true,
    },
  ],
  timestamps: true,
}
