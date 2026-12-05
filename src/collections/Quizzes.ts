import type { CollectionConfig } from 'payload'
import { authenticated } from '../access/authenticated'

export const Quizzes: CollectionConfig = {
  slug: 'quizzes',
  admin: {
    useAsTitle: 'title',
    group: 'Обратная связь',
    defaultColumns: ['title', 'status', 'updatedAt'],
    description: 'Создавайте тесты с вопросами, вариантами ответов и решениями. Затем размещайте их на страницах блоком «Тест».',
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
          if (options.length < 2) throw new Error(`Вопрос ${index + 1}: добавьте минимум два варианта ответа.`)
          if (question.answerMode === 'single' && correctCount !== 1) {
            throw new Error(`Вопрос ${index + 1}: для одиночного выбора отметьте ровно один правильный ответ.`)
          }
          if (question.answerMode === 'multiple' && correctCount < 1) {
            throw new Error(`Вопрос ${index + 1}: отметьте хотя бы один правильный ответ.`)
          }
          if (!Number.isInteger(question.points) || question.points < 1 || question.points > 100) {
            throw new Error(`Вопрос ${index + 1}: количество баллов должно быть целым числом от 1 до 100.`)
          }
        }
        return data
      },
    ],
  },
  fields: [
    { name: 'title', type: 'text', label: 'Название теста', required: true },
    { name: 'description', type: 'textarea', label: 'Описание' },
    {
      name: 'status', type: 'select', label: 'Состояние', required: true, defaultValue: 'draft', index: true,
      options: [{ label: 'Черновик', value: 'draft' }, { label: 'Опубликован', value: 'published' }, { label: 'Закрыт', value: 'closed' }],
    },
    {
      name: 'questions', type: 'array', label: 'Вопросы', minRows: 1, labels: { singular: 'Вопрос', plural: 'Вопросы' },
      fields: [
        { name: 'prompt', type: 'richText', label: 'Вопрос', required: true },
        { name: 'image', type: 'upload', relationTo: 'media', label: 'Изображение' },
        {
          name: 'answerMode', type: 'select', label: 'Выбор ответа', required: true, defaultValue: 'single',
          options: [{ label: 'Один вариант', value: 'single' }, { label: 'Несколько вариантов', value: 'multiple' }],
        },
        {
          name: 'options', type: 'array', label: 'Варианты ответа', minRows: 2, labels: { singular: 'Вариант', plural: 'Варианты' },
          fields: [
            { name: 'label', type: 'text', label: 'Текст варианта', required: true },
            { name: 'isCorrect', type: 'checkbox', label: 'Правильный ответ', defaultValue: false },
          ],
        },
        { name: 'explanation', type: 'richText', label: 'Решение и объяснение' },
        { name: 'points', type: 'number', label: 'Баллы за вопрос', required: true, defaultValue: 1, min: 1, max: 100 },
      ],
    },
    {
      name: 'settings', type: 'group', label: 'Настройки прохождения',
      fields: [
        { name: 'passPercent', type: 'number', label: 'Проходной процент', defaultValue: 70, min: 1, max: 100 },
        { name: 'timeLimitMinutes', type: 'number', label: 'Ограничение времени (минуты)', min: 1, max: 600, admin: { description: 'Оставьте пустым без ограничения.' } },
        { name: 'attemptLimit', type: 'number', label: 'Максимум попыток на браузер', min: 1, max: 100, admin: { description: 'Оставьте пустым без ограничения.' } },
        { name: 'shuffleQuestions', type: 'checkbox', label: 'Перемешивать вопросы', defaultValue: false },
        { name: 'shuffleOptions', type: 'checkbox', label: 'Перемешивать варианты ответов', defaultValue: false },
        { name: 'allowBack', type: 'checkbox', label: 'Разрешить возвращаться к предыдущим вопросам', defaultValue: true },
        {
          name: 'feedbackMode', type: 'select', label: 'Когда показывать правильные ответы и решения', defaultValue: 'end', required: true,
          options: [{ label: 'После завершения теста', value: 'end' }, { label: 'Не показывать', value: 'never' }],
        },
        { name: 'allowRetake', type: 'checkbox', label: 'Разрешить повторное прохождение', defaultValue: true },
      ],
    },
    {
      name: 'statistics', type: 'ui',
      admin: { components: { Field: '@/components/Quizzes/StatisticsField' } },
    },
  ],
  timestamps: true,
}
