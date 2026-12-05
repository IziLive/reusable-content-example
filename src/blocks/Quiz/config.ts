import type { Block } from 'payload'

export const QuizBlock: Block = {
  slug: 'quiz',
  interfaceName: 'QuizBlock',
  labels: { singular: 'Тест', plural: 'Тесты' },
  fields: [
    { name: 'quiz', type: 'relationship', relationTo: 'quizzes', required: true, label: 'Тест' },
  ],
}
