import type { CollectionConfig, PayloadRequest } from 'payload'
import { authenticated } from '../access/authenticated'

type OptionWithID = { id?: string | null }

const getVotesCollection = (req: PayloadRequest) => {
  const database = req.payload.db.connection.db
  if (!database) throw new Error('База данных недоступна: нельзя проверить сохранённые голоса.')
  return database.collection('poll_votes')
}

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
  hooks: {
    beforeChange: [
      async ({ data, originalDoc, operation, req }) => {
        if (operation !== 'update' || !originalDoc?.id || !Array.isArray(data.options)) return data

        const votes = getVotesCollection(req)
        const totalVotes = await votes.countDocuments({ pollID: String(originalDoc.id) })
        if (!totalVotes) return data

        const previousOptions = (originalDoc.options || []) as OptionWithID[]
        const nextOptions = data.options as OptionWithID[]
        const nextIDs = new Set(nextOptions.map((option) => String(option.id || '')).filter(Boolean))
        const removed = previousOptions.filter((option) => option.id && !nextIDs.has(String(option.id)))

        if (removed.length) {
          throw new Error('Нельзя удалять варианты ответа: в этом опросе уже есть голоса. Можно изменить текст варианта или закрыть опрос.')
        }

        return data
      },
    ],
    beforeDelete: [
      async ({ id, req }) => {
        const poll = await req.payload.findByID({
          collection: 'polls',
          id,
          depth: 0,
          overrideAccess: true,
        })

        const votes = getVotesCollection(req)
        const totalVotes = await votes.countDocuments({ pollID: String(id) })

        if (totalVotes && poll.status !== 'closed') {
          throw new Error('Сначала закройте опрос. После закрытия его можно удалить вместе с результатами голосования.')
        }
      },
    ],
    afterDelete: [
      async ({ id, req }) => {
        const votes = getVotesCollection(req)
        await votes.deleteMany({ pollID: String(id) })
      },
    ],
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
    {
      name: 'results',
      type: 'ui',
      admin: {
        components: {
          Field: '@/components/Polls/ResultsField',
        },
      },
    },
  ],
  timestamps: true,
}
