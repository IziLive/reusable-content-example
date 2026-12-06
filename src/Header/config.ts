import type { GlobalConfig } from 'payload'

import { link } from '@/fields/link'
import { revalidateHeader } from './hooks/revalidateHeader'

const colorField = (name: string, label: string, defaultValue: string) => ({
  name,
  type: 'text' as const,
  label,
  defaultValue,
  validate: (value: unknown) =>
    !value || (typeof value === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)) || 'Enter a valid hex color, for example #ffffff.',
})

const appearanceFields = () => [
  colorField('backgroundColor', 'Background color', '#ffffff'),
  {
    name: 'backgroundOpacity',
    type: 'number' as const,
    label: 'Background opacity (%)',
    min: 0,
    max: 100,
    defaultValue: 100,
  },
  colorField('textColor', 'Menu text color', '#0d0d0d'),
  colorField('hoverColor', 'Menu hover color', '#2563eb'),
  colorField('iconColor', 'Icon color', '#0d0d0d'),
  colorField('submenuBackgroundColor', 'Submenu background color', '#ffffff'),
  {
    name: 'submenuBackgroundOpacity',
    type: 'number' as const,
    label: 'Submenu background opacity (%)',
    min: 0,
    max: 100,
    defaultValue: 100,
  },
  colorField('submenuTextColor', 'Submenu text color', '#0d0d0d'),
]

export const Header: GlobalConfig = {
  slug: 'header',
  access: {
    read: () => true,
  },
  fields: [
    {
      name: 'menu',
      type: 'relationship',
      relationTo: 'navigation-menus',
      admin: {
        description: 'Select the navigation menu displayed in the header.',
      },
    },
    {
      name: 'navItems',
      type: 'array',
      fields: [
        link({
          appearances: false,
        }),
      ],
      maxRows: 6,
      admin: {
        initCollapsed: true,
        components: {
          RowLabel: '@/Header/RowLabel#RowLabel',
        },
      },
    },
    {
      name: 'menuAlignment',
      type: 'select',
      label: 'Menu alignment',
      defaultValue: 'left',
      options: [
        { label: 'Left', value: 'left' },
        { label: 'Center', value: 'center' },
        { label: 'Right', value: 'right' },
      ],
      admin: {
        description: 'Align the menu between the fixed logo and search icon. The logo and search positions do not change.',
      },
    },
    {
      name: 'appearance',
      type: 'group',
      label: 'Header appearance',
      fields: [
        {
          name: 'default',
          type: 'group',
          label: 'Regular pages',
          fields: appearanceFields(),
        },
        {
          name: 'overHero',
          type: 'group',
          label: 'Over Hero image',
          fields: appearanceFields(),
        },
      ],
    },
    {
      name: 'hideOnScroll',
      type: 'checkbox',
      label: 'Hide on scroll down, show on scroll up',
      defaultValue: false,
      admin: {
        description: 'When enabled, the header stays at the top, hides while scrolling down, and reappears while scrolling up.',
      },
    },
  ],
  hooks: {
    afterChange: [revalidateHeader],
  },
}
