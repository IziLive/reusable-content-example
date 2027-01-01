import type { GlobalConfig } from 'payload'

import { authenticated } from '@/access/authenticated'

export const Maintenance: GlobalConfig = {
  slug: 'maintenance',
  label: 'Технический перерыв',
  access: {
    read: authenticated,
    update: authenticated,
  },
  admin: {
    group: 'Settings',
    description:
      'Включение технического перерыва, оформление страницы и автоматическое время возобновления сайта.',
  },
  fields: [
    {
      name: 'enabled',
      type: 'checkbox',
      label: 'Включить технический перерыв',
      defaultValue: false,
      admin: {
        description:
          'После включения публичные страницы сайта будут временно недоступны. Админка и API продолжат работать.',
      },
    },
    {
      name: 'title',
      type: 'text',
      label: 'Заголовок',
      defaultValue: 'На сайте проводятся технические работы',
      required: true,
    },
    {
      name: 'description',
      type: 'textarea',
      label: 'Описание',
      defaultValue:
        'Мы обновляем сайт, чтобы сделать его ещё удобнее. Пожалуйста, загляните немного позже.',
    },
    {
      name: 'eyebrowText',
      type: 'text',
      label: 'Надпись над заголовком',
      defaultValue: 'Технический перерыв',
    },
    {
      name: 'countdownHeading',
      type: 'text',
      label: 'Подпись обратного отсчёта',
      defaultValue: 'До завершения работ осталось',
    },
    {
      name: 'daysLabel',
      type: 'text',
      label: 'Подпись дней',
      defaultValue: 'дней',
    },
    {
      name: 'hoursLabel',
      type: 'text',
      label: 'Подпись часов',
      defaultValue: 'часов',
    },
    {
      name: 'minutesLabel',
      type: 'text',
      label: 'Подпись минут',
      defaultValue: 'минут',
    },
    {
      name: 'secondsLabel',
      type: 'text',
      label: 'Подпись секунд',
      defaultValue: 'секунд',
    },
    {
      name: 'completionPrefix',
      type: 'text',
      label: 'Текст перед датой окончания',
      defaultValue: 'Планируемое завершение:',
    },
    {
      name: 'indefiniteMessage',
      type: 'textarea',
      label: 'Сообщение без установленного срока',
      defaultValue: 'Работы могут занять некоторое время. Спасибо за понимание.',
    },
    {
      name: 'footerText',
      type: 'text',
      label: 'Нижний текст страницы',
      defaultValue: 'Спасибо за терпение и понимание',
    },
    {
      name: 'backgroundImage',
      type: 'upload',
      relationTo: 'media',
      label: 'Фоновое изображение',
    },
    {
      name: 'backgroundPosition',
      type: 'select',
      label: 'Положение фонового изображения',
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
      type: 'number',
      label: 'Затемнение фонового изображения (%)',
      defaultValue: 58,
      min: 0,
      max: 90,
      admin: {
        step: 5,
      },
    },
    {
      name: 'endAt',
      type: 'date',
      label: 'Планируемое окончание работ',
      timezone: {
        defaultTimezone: 'Europe/Berlin',
        supportedTimezones: [
          { label: 'Берлин', value: 'Europe/Berlin' },
          { label: 'Москва', value: 'Europe/Moscow' },
          { label: 'Лондон', value: 'Europe/London' },
          { label: 'Нью-Йорк', value: 'America/New_York' },
          { label: 'Дубай', value: 'Asia/Dubai' },
          { label: 'UTC', value: 'UTC' },
        ],
      },
      admin: {
        date: {
          pickerAppearance: 'dayAndTime',
          displayFormat: 'dd.MM.yyyy HH:mm',
          timeIntervals: 5,
        },
        description:
          'Если дата и время заданы, сайт автоматически возобновит работу после этого момента. Если поле пустое, перерыв продлится до ручного отключения.',
      },
    },
    {
      name: 'showCountdown',
      type: 'checkbox',
      label: 'Показывать обратный отсчёт',
      defaultValue: true,
      admin: {
        description: 'Отображать оставшееся время до планируемого окончания работ.',
      },
    },
  ],
}
