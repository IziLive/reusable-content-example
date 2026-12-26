import type { CollectionConfig } from 'payload'
import { authenticated } from '../access/authenticated'

export const Quizzes: CollectionConfig = {
  slug: 'quizzes',
  admin: {
    useAsTitle: 'title',
    group: 'Engagement',
    defaultColumns: ['title', 'status', 'updatedAt'],
    description: 'Create quizzes with questions, answer options, and explanations. Then add them to pages using the Quiz block.',
  },
  access: {
    create: authenticated,
    read: authenticated,
    update: authenticated,
    delete: authenticated,
  },
  hooks: {
    beforeChange: [
      ({ data }) => {
        if (!Array.isArray(data.questions)) return data
        for (const [index, question] of data.questions.entries()) {
          const options = Array.isArray(question.options) ? question.options : []
          const correctCount = options.filter((option: { isCorrect?: boolean }) => option.isCorrect === true).length
          if (options.length < 2) throw new Error(`Question ${index + 1}: add at least two answer options.`)
          if (question.answerMode === 'single' && correctCount !== 1) {
            throw new Error(`Question ${index + 1}: for single-choice questions, mark exactly one correct answer.`)
          }
          if (question.answerMode === 'multiple' && correctCount < 1) {
            throw new Error(`Question ${index + 1}: mark at least one correct answer.`)
          }
          if (!Number.isInteger(question.points) || question.points < 1 || question.points > 100) {
            throw new Error(`Question ${index + 1}: the points value must be an integer between 1 and 100.`)
          }
        }
        return data
      },
    ],
  },
  fields: [
    { name: 'title', type: 'text', label: 'Quiz title', required: true },
    { name: 'description', type: 'textarea', label: 'Description' },
    {
      name: 'status', type: 'select', label: 'Status', required: true, defaultValue: 'draft', index: true,
      options: [{ label: 'Draft', value: 'draft' }, { label: 'Published', value: 'published' }, { label: 'Closed', value: 'closed' }],
    },
    {
      name: 'questions', type: 'array', label: 'Questionы', minRows: 1, labels: { singular: 'Question', plural: 'Questionы' },
      fields: [
        { name: 'prompt', type: 'richText', label: 'Question', required: true },
        { name: 'image', type: 'upload', relationTo: 'media', label: 'Image' },
        {
          name: 'answerMode', type: 'select', label: 'Answer selection', required: true, defaultValue: 'single',
          options: [{ label: 'Single choice', value: 'single' }, { label: 'Multiple choices', value: 'multiple' }],
        },
        {
          name: 'options', type: 'array', label: 'Answer options', minRows: 2, labels: { singular: 'Option', plural: 'Optionы' },
          fields: [
            { name: 'label', type: 'text', label: 'Option text', required: true },
            { name: 'isCorrect', type: 'checkbox', label: 'Correct answer', defaultValue: false },
          ],
        },
        { name: 'explanation', type: 'richText', label: 'Explanation' },
        { name: 'points', type: 'number', label: 'Points per question', required: true, defaultValue: 1, min: 1, max: 100 },
      ],
    },
    {
      name: 'settings', type: 'group', label: 'Quiz settings',
      fields: [
        { name: 'passPercent', type: 'number', label: 'Passing score (%)', defaultValue: 70, min: 1, max: 100 },
        { name: 'timeLimitMinutes', type: 'number', label: 'Time limit (minutes)', min: 1, max: 600, admin: { description: 'Leave empty for no limit.' } },
        { name: 'attemptLimit', type: 'number', label: 'Maximum attempts per browser', min: 1, max: 100, admin: { description: 'Leave empty for no limit.' } },
        { name: 'shuffleQuestions', type: 'checkbox', label: 'Shuffle questions', defaultValue: false },
        { name: 'shuffleOptions', type: 'checkbox', label: 'Shuffle answer options', defaultValue: false },
        { name: 'allowBack', type: 'checkbox', label: 'Allow returning to previous questions', defaultValue: true },
        {
          name: 'feedbackMode', type: 'select', label: 'When to show correct answers and explanations', defaultValue: 'end', required: true,
          options: [{ label: 'After quiz completion', value: 'end' }, { label: 'Never show', value: 'never' }],
        },
        { name: 'allowRetake', type: 'checkbox', label: 'Allow retakes', defaultValue: true },
      ],
    },
    {
      name: 'statistics', type: 'ui',
      admin: { components: { Field: '@/components/Quizzes/StatisticsField' } },
    },
  ],
  timestamps: true,
}
