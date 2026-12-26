import type { CollectionConfig } from 'payload'

import { authenticated } from '../access/authenticated'

export const Popups: CollectionConfig = {
  slug: 'popups',
  labels: { singular: 'Popup', plural: 'Popups' },
  admin: {
    useAsTitle: 'title',
    group: 'Content',
    defaultColumns: ['title', 'status', 'trigger', 'updatedAt'],
    description: 'Manage the site's popups.',
  },
  access: {
    create: authenticated,
    read: ({ req }) => req.user ? true : { status: { equals: 'published' }, enabled: { equals: true } },
    update: authenticated,
    delete: authenticated,
  },
  fields: [
    { name: 'title', type: 'text', label: 'Admin title', required: true },
    { name: 'enabled', type: 'checkbox', label: 'Enabled', defaultValue: false, admin: { position: 'sidebar' } },
    {
      name: 'status', type: 'select', label: 'Status', required: true, defaultValue: 'draft', index: true,
      options: [{ label: 'Draft', value: 'draft' }, { label: 'Published', value: 'published' }],
      admin: { position: 'sidebar' },
    },
    { name: 'heading', type: 'text', label: 'Popup heading', required: true, maxLength: 160 },
    { name: 'message', type: 'textarea', label: 'Text', maxLength: 2000 },
    { name: 'image', type: 'upload', relationTo: 'media', label: 'Image' },
    {
      name: 'imagePosition',
      type: 'select',
      label: 'Image position',
      defaultValue: 'top',
      options: [
        { label: 'Above text', value: 'top' },
        { label: 'Left of text', value: 'left' },
        { label: 'Right of text', value: 'right' },
      ],
      admin: {
        condition: (_, siblingData) => Boolean(siblingData?.image),
        description: 'On mobile devices, the image is displayed above the text.',
      },
    },
    {
      name: 'imageHeight',
      type: 'number',
      label: 'Image height (%)',
      defaultValue: 40,
      min: 20,
      max: 80,
      admin: {
        condition: (_, siblingData) => Boolean(siblingData?.image) && siblingData?.imagePosition === 'top',
        description: 'The text area automatically fills the remaining popup space.',
      },
    },
    {
      name: 'imageWidth',
      type: 'number',
      label: 'Image width (%)',
      defaultValue: 40,
      min: 20,
      max: 80,
      admin: {
        condition: (_, siblingData) => Boolean(siblingData?.image) && ['left', 'right'].includes(siblingData?.imagePosition),
        description: 'The text area automatically fills the remaining width. This setting does not apply on mobile devices.',
      },
    },
    {
      name: 'pageMode',
      type: 'select',
      label: 'Display on',
      defaultValue: 'all',
      options: [
        { label: 'Entire site', value: 'all' },
        { label: 'Only on selected pages', value: 'include' },
        { label: 'All pages except selected pages', value: 'exclude' },
      ],
    },
    {
      name: 'pages',
      type: 'relationship',
      relationTo: 'pages',
      hasMany: true,
      label: 'Select pages',
      admin: {
        condition: (_, siblingData) => siblingData?.pageMode === 'include' || siblingData?.pageMode === 'exclude',
        description: 'Select at least one page when using a page-specific display mode.',
      },
    },
    {
      name: 'devices',
      type: 'select',
      label: 'Devices',
      hasMany: true,
      defaultValue: ['desktop', 'tablet', 'mobile'],
      options: [
        { label: 'Desktop', value: 'desktop' },
        { label: 'Tablet', value: 'tablet' },
        { label: 'Mobile', value: 'mobile' },
      ],
      admin: { description: 'Select all options to display the popup on every device.' },
    },
    {
      name: 'priority',
      type: 'number',
      label: 'Priority',
      defaultValue: 0,
      min: -100,
      max: 100,
      admin: { description: 'Higher values give this popup priority over other eligible popups.' },
    },
    {
      name: 'startAt',
      type: 'date',
      label: 'Start date and time',
      admin: {
        date: { pickerAppearance: 'dayAndTime' },
        description: 'Optional. The popup will not appear before this date and time.',
      },
    },
    {
      name: 'endAt',
      type: 'date',
      label: 'End date and time',
      admin: {
        date: { pickerAppearance: 'dayAndTime' },
        description: 'Optional. The popup will stop appearing after this date and time.',
      },
    },
    {
      name: 'trigger', type: 'select', label: 'When to display', required: true, defaultValue: 'delay',
      options: [
        { label: 'On page load', value: 'load' },
        { label: 'After a delay', value: 'delay' },
        { label: 'On exit intent (desktop only)', value: 'exitIntent' },
        { label: 'After scrolling', value: 'scroll' },
        { label: 'After inactivity', value: 'idle' },
        { label: 'Manual', value: 'manual' },
      ],
    },
    {
      name: 'manualTriggerKey',
      type: 'text',
      label: 'Trigger ID',
      maxLength: 80,
      admin: {
        condition: (_, siblingData) => siblingData?.trigger === 'manual',
        description: 'A unique value used to open the popup with data-popup-trigger, for example: subscribe or special-offer.',
      },
    },
    {
      name: 'delaySeconds', type: 'number', label: 'Display delay (seconds)', min: 1, max: 3600, defaultValue: 5,
      admin: { condition: (_, siblingData) => siblingData?.trigger === 'delay' },
    },
    {
      name: 'scrollPercent',
      type: 'number',
      label: 'Scroll threshold (%)',
      min: 1,
      max: 100,
      defaultValue: 50,
      admin: {
        condition: (_, siblingData) => siblingData?.trigger === 'scroll',
        description: 'The popup appears when a visitor scrolls through the specified percentage of the page.',
      },
    },
    {
      name: 'idleSeconds',
      type: 'number',
      label: 'Inactivity duration (seconds)',
      min: 1,
      max: 3600,
      defaultValue: 30,
      admin: {
        condition: (_, siblingData) => siblingData?.trigger === 'idle',
        description: 'The timer resets whenever the visitor interacts with the page.',
      },
    },
    {
      name: 'frequency', type: 'select', label: 'Display frequency', required: true, defaultValue: 'session',
      options: [
        { label: 'Every time', value: 'always' },
        { label: 'Once per session', value: 'session' },
        { label: 'Once per day', value: 'daily' },
      ],
    },
    {
      name: 'closeOnBackdrop',
      type: 'checkbox',
      label: 'Close when clicking outside',
      defaultValue: true,
      admin: { description: 'When disabled, the popup can only be closed using its close button or a button action.' },
    },
    {
      name: 'closeOnEscape',
      type: 'checkbox',
      label: 'Close with the Esc key',
      defaultValue: true,
    },
    {
      name: 'buttons',
      type: 'array',
      label: 'Buttons and actions',
      minRows: 0,
      maxRows: 5,
      labels: { singular: 'button', plural: 'buttons' },
      fields: [
        { name: 'label', type: 'text', label: 'Button label', required: true, maxLength: 60 },
        {
          name: 'action',
          type: 'select',
          label: 'Action',
          required: true,
          defaultValue: 'link',
          options: [
            { label: 'Follow link', value: 'link' },
            { label: 'Close popup', value: 'close' },
            { label: 'Open another popup', value: 'openPopup' },
          ],
        },
        {
          name: 'url',
          type: 'text',
          label: 'Destination URL',
          admin: {
            condition: (_, siblingData) => siblingData?.action === 'link',
            description: 'An internal path (for example, /contacts) or a full external URL.',
          },
        },
        {
          name: 'targetPopup',
          type: 'relationship',
          relationTo: 'popups',
          label: 'Popup to open',
          filterOptions: ({ id }) => (id ? { id: { not_equals: id } } : true),
          admin: {
            condition: (_, siblingData) => siblingData?.action === 'openPopup',
            description: 'The current popup cannot be selected as the target.',
          },
        },
        {
          name: 'appearance',
          type: 'select',
          label: 'Button style',
          defaultValue: 'primary',
          options: [
            { label: 'Primary', value: 'primary' },
            { label: 'Secondary', value: 'secondary' },
          ],
        },
      ],
    },
    // Hidden legacy fields are retained for compatibility with existing records.
    { name: 'buttonLabel', type: 'text', admin: { hidden: true } },
    { name: 'buttonUrl', type: 'text', admin: { hidden: true } },
  ],
  timestamps: true,
}
