import type { GlobalConfig } from 'payload'

import { authenticated } from '@/access/authenticated'
import { revalidateSiteIdentity } from './hooks/revalidateSiteIdentity'

const dimensionField = (name: string, label: string, defaultValue: number) => ({
  name,
  type: 'number' as const,
  label,
  defaultValue,
  min: 1,
  max: 1000,
  admin: {
    description: 'Maximum value in pixels. The image retains its original aspect ratio.',
    step: 1,
  },
  validate: (value: unknown) =>
    value === null || value === undefined ||
    (typeof value === 'number' && Number.isSafeInteger(value) && value >= 1 && value <= 1000)
      ? true
      : 'Enter an integer between 1 and 1000.',
})

const logoFields = (mobileWidth: number) => [
  {
    name: 'logo',
    type: 'upload' as const,
    relationTo: 'media' as const,
    label: 'Light theme logo',
    admin: {
      description: 'The primary logo for the light theme. Also used when no dark theme logo is selected.',
    },
  },
  {
    name: 'darkLogo',
    type: 'upload' as const,
    relationTo: 'media' as const,
    label: 'Dark theme logo',
    admin: {
      description: 'Optional logo for the dark theme. The light theme logo is used if none is selected.',
    },
  },
  dimensionField('width', 'Maximum desktop width (px)', 150),
  dimensionField('mobileWidth', 'Maximum mobile width (px)', mobileWidth),
  dimensionField('height', 'Maximum height (px)', 34),
]

export const SiteIdentity: GlobalConfig = {
  slug: 'site-identity',
  label: 'Site Identity',
  access: {
    read: () => true,
    update: authenticated,
  },
  admin: {
    group: 'Settings',
    description: 'Site logos for light and dark themes, plus the favicon.',
  },
  fields: [
    {
      name: 'header',
      type: 'group',
      label: 'Header logo',
      fields: logoFields(110),
    },
    {
      name: 'footer',
      type: 'group',
      label: 'Footer logo',
      fields: logoFields(120),
    },
    {
      name: 'favicon',
      type: 'upload',
      relationTo: 'media',
      label: 'Favicon',
      admin: {
        description: 'Select or replace an SVG, PNG, or ICO file in the media library. If no file is selected, the current favicon.ico and favicon.svg files are used.',
      },
    },
  ],
  hooks: {
    afterChange: [revalidateSiteIdentity],
  },
}
