import type { Field } from 'payload'

const colorField = (name: string, label: string, description?: string): Field => ({
  name,
  type: 'text',
  label,
  maxLength: 7,
  admin: {
    components: { Field: '@/components/Polls/ColorField' },
    placeholder: '#2563eb',
    description: description || 'HEX-цвет, например #2563eb. Оставьте пустым для наследования.',
  },
})

export const pollAppearanceFields: Field[] = [
  {
    name: 'cardStyle',
    type: 'select',
    label: 'Вид блока',
    options: [
      { label: 'Карточка', value: 'card' },
      { label: 'Минималистичный', value: 'plain' },
    ],
  },
  {
    name: 'width',
    type: 'select',
    label: 'Ширина',
    options: [
      { label: 'На всю ширину', value: 'full' },
      { label: 'Компактная', value: 'compact' },
    ],
  },
  colorField('backgroundColor', 'Фон блока'),
  colorField('borderColor', 'Рамка блока'),
  {
    name: 'borderWidth',
    type: 'select',
    label: 'Толщина рамки',
    options: [
      { label: 'Без рамки', value: 'none' },
      { label: 'Тонкая', value: 'thin' },
      { label: 'Средняя', value: 'medium' },
    ],
  },
  {
    name: 'radius',
    type: 'select',
    label: 'Скругление блока',
    options: [
      { label: 'Без скругления', value: 'none' },
      { label: 'Небольшое', value: 'small' },
      { label: 'Среднее', value: 'medium' },
      { label: 'Большое', value: 'large' },
    ],
  },
  colorField('titleColor', 'Цвет заголовка'),
  colorField('textColor', 'Цвет текста'),
  colorField('optionBackgroundColor', 'Фон вариантов ответа'),
  colorField('optionBorderColor', 'Рамка вариантов ответа'),
  colorField('selectedColor', 'Цвет выбранного варианта'),
  colorField('buttonColor', 'Фон кнопки голосования'),
  colorField('buttonTextColor', 'Текст кнопки'),
  {
    name: 'buttonRadius',
    type: 'select',
    label: 'Форма кнопки',
    options: [
      { label: 'Как у блока', value: 'inherit' },
      { label: 'Скруглённая', value: 'rounded' },
      { label: 'Овальная', value: 'pill' },
      { label: 'Прямая', value: 'square' },
    ],
  },
  colorField('resultBarColor', 'Цвет полос результатов'),
  {
    name: 'spacing',
    type: 'select',
    label: 'Отступы',
    options: [
      { label: 'Компактные', value: 'compact' },
      { label: 'Обычные', value: 'normal' },
      { label: 'Свободные', value: 'relaxed' },
    ],
  },
]
