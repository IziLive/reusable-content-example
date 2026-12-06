import type { GlobalConfig } from 'payload'

import { link } from '@/fields/link'
import { revalidateHeader } from './hooks/revalidateHeader'

const colorField = (name: string, label: string, defaultValue?: string) => ({
  name,
  type: 'text' as const,
  label,
  ...(defaultValue ? { defaultValue } : {}),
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
    defaultValue: 0,
  },
  colorField('textColor', 'Menu text color'),
  colorField('hoverColor', 'Menu hover color'),
  colorField('iconColor', 'Search and menu icon color'),
  colorField('logoColor', 'Logo color'),
  colorField('submenuBackgroundColor', 'Submenu background color'),
  {
    name: 'submenuBackgroundOpacity',
    type: 'number' as const,
    label: 'Submenu background opacity (%)',
    min: 0,
    max: 100,
    defaultValue: 0,
  },
  colorField('submenuTextColor', 'Submenu text color'),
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
          label: 'Header settings',
          fields: appearanceFields(),
          admin: {
            description: 'These settings apply to the header on all pages and in every Hero mode.',
          },
        },
      ],
    },
    {
      name: 'hideOnScroll',
      type: 'checkbox',
      label: 'Hide on scroll down, show on scroll up',
      defaultValue: false,
      admin: {
        description: 'When enabled, the header hides as the page scrolls down and reappears as it scrolls up.',
      },
    },
    {
      name: 'resetHeaderSettings',
      type: 'ui',
      admin: {
        components: {
          Field: '@/Header/ResetHeaderSettings#ResetHeaderSettings',
        },
      },
    },
  ],
  hooks: {
    afterChange: [revalidateHeader],
  },
}
