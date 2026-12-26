import type { Block } from 'payload'

export const QuizBlock: Block = {
  slug: 'quiz',
  interfaceName: 'QuizBlock',
  labels: { singular: 'Quiz', plural: 'Quizы' },
  fields: [
    { name: 'quiz', type: 'relationship', relationTo: 'quizzes', required: true, label: 'Quiz' },
  ],
}
