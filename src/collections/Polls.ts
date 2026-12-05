import type { CollectionConfig } from 'payload'
import { authenticated } from '../access/authenticated'

export const Polls: CollectionConfig = {
  slug: 'polls',
  admin: {
    useAsTitle: 'question',
    group: 'Обратная связь',
    defaultColumns: ['question', 'status', 'selectionMode', 'updatedAt'],
    description: 'Создавайте опросы отдельно от страниц, затем вставляйте их в нужные места блоком «Опрос».',
  },
  access: {
    create: authenticated,
    read: authenticated,
    update: authenticated,
    delete: authenticated,
  },
  fields: [
    { name: 'question', type: 'text', label: 'Вопрос', required: true, maxLength: 300 },
    {
      name: 'options',
      type: 'array',
      label: 'Варианты ответа',
      minRows: 2,
      maxRows: 20,
      labels: { singular: 'Вариант', plural: 'Варианты' },
      fields: [{ name: 'label', type: 'text', label: 'Текст варианта', required: true, maxLength: 200 }],
    },
    {
      name: 'selectionMode',
      type: 'select',
      label: 'Выбор ответа',
      required: true,
      defaultValue: 'single',
      options: [
        { label: 'Один вариант', value: 'single' },
        { label: 'Несколько вариантов', value: 'multiple' },
      ],
    },
    {
      name: 'allowVoteChange',
      type: 'checkbox',
      label: 'Разрешить изменить голос',
      defaultValue: false,
    },
    {
      name: 'resultsVisibility',
      type: 'select',
      label: 'Когда показывать результаты',
      required: true,
      defaultValue: 'afterVote',
      options: [
        { label: 'После голосования', value: 'afterVote' },
        { label: 'Всегда', value: 'always' },
        { label: 'Только после закрытия', value: 'afterClose' },
      ],
    },
    {
      name: 'startsAt',
      type: 'date',
      label: 'Дата и время начала',
      admin: { description: 'Оставьте пустым, чтобы опрос был доступен сразу.' },
    },
    {
      name: 'endsAt',
      type: 'date',
      label: 'Дата и время окончания',
      admin: { description: 'Оставьте пустым, чтобы не ограничивать срок.' },
    },
    {
      name: 'status',
      type: 'select',
      label: 'Состояние',
      required: true,
      defaultValue: 'draft',
      options: [
        { label: 'Черновик', value: 'draft' },
        { label: 'Открыт', value: 'open' },
        { label: 'Закрыт', value: 'closed' },
      ],
      index: true,
    },
  ],
  timestamps: true,
}
