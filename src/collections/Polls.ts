import type { CollectionConfig, PayloadRequest } from 'payload'
import { authenticated } from '../access/authenticated'

type OptionWithID = { id?: string | null }

const getVotesCollection = (req: PayloadRequest) => {
  const database = req.payload.db.connection.db
  if (!database) throw new Error('Database unavailable: saved votes cannot be checked.')
  return database.collection('poll_votes')
}

export const Polls: CollectionConfig = {
  slug: 'polls',
  admin: {
    useAsTitle: 'question',
    group: 'Engagement',
    defaultColumns: ['question', 'status', 'selectionMode', 'updatedAt'],
    description: 'Create polls separately from pages, then insert them where needed using the Poll block.',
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
          throw new Error('Answer options cannot be deleted because this poll already has votes. You can edit an option's text or close the poll.')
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
          throw new Error('Close the poll first. Once closed, it can be deleted along with its voting results.')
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
    { name: 'question', type: 'text', label: 'Question', required: true, maxLength: 300 },
    {
      name: 'options',
      type: 'array',
      label: 'Answer options',
      minRows: 2,
      maxRows: 20,
      labels: { singular: 'Option', plural: 'Optionы' },
      fields: [{ name: 'label', type: 'text', label: 'Text варианта', required: true, maxLength: 200 }],
    },
    {
      name: 'selectionMode',
      type: 'select',
      label: 'Answer selection',
      required: true,
      defaultValue: 'single',
      options: [
        { label: 'Single choice', value: 'single' },
        { label: 'Multiple choices', value: 'multiple' },
      ],
    },
    {
      name: 'allowVoteChange',
      type: 'checkbox',
      label: 'Allow vote changes',
      defaultValue: false,
    },
    {
      name: 'resultsVisibility',
      type: 'select',
      label: 'Display trigger результаты',
      required: true,
      defaultValue: 'afterVote',
      options: [
        { label: 'After voting', value: 'afterVote' },
        { label: 'Always', value: 'always' },
        { label: 'Only after closing', value: 'afterClose' },
      ],
    },
    {
      name: 'startsAt',
      type: 'date',
      label: 'Start date and time',
      admin: { description: 'Leave empty to make the poll available immediately.' },
    },
    {
      name: 'endsAt',
      type: 'date',
      label: 'End date and time',
      admin: { description: 'Leave empty for no end date.' },
    },
    {
      name: 'status',
      type: 'select',
      label: 'Status',
      required: true,
      defaultValue: 'draft',
      options: [
        { label: 'Draft', value: 'draft' },
        { label: 'Open', value: 'open' },
        { label: 'Closed', value: 'closed' },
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
