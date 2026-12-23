import type { GlobalConfig } from 'payload'

import { authenticated } from '@/access/authenticated'

const positionOptions = [
  { label: 'Top left', value: 'top-left' },
  { label: 'Top center', value: 'top-center' },
  { label: 'Top right', value: 'top-right' },
  { label: 'Middle left', value: 'middle-left' },
  { label: 'Center', value: 'center' },
  { label: 'Middle right', value: 'middle-right' },
  { label: 'Bottom left', value: 'bottom-left' },
  { label: 'Bottom center', value: 'bottom-center' },
  { label: 'Bottom right', value: 'bottom-right' },
]

export const MediaSettings: GlobalConfig = {
  slug: 'media-settings',
  label: 'Media settings',
  access: {
    read: authenticated,
    update: authenticated,
  },
  admin: {
    group: 'Settings',
  },
  fields: [
    {
      name: 'watermark',
      type: 'group',
      label: 'Image watermark',
      fields: [
        {
          name: 'enabled',
          type: 'checkbox',
          label: 'Enable the global watermark policy',
          defaultValue: false,
        },
        {
          name: 'type',
          type: 'radio',
          label: 'Watermark type',
          defaultValue: 'text',
          options: [
            { label: 'Text', value: 'text' },
            { label: 'Image / logo', value: 'image' },
          ],
          admin: {
            condition: (_, siblingData) => siblingData?.enabled === true,
          },
        },
        {
          name: 'position',
          type: 'select',
          label: 'Position',
          defaultValue: 'bottom-right',
          options: positionOptions,
          admin: {
            condition: (_, siblingData) => siblingData?.enabled === true,
          },
        },
        {
          name: 'opacity',
          type: 'number',
          label: 'Opacity',
          defaultValue: 0.65,
          min: 0.05,
          max: 1,
          admin: {
            step: 0.05,
            description: 'A value from 0.05 (5%) to 1 (100%).',
            condition: (_, siblingData) => siblingData?.enabled === true,
          },
          validate: (value: number | null | undefined) =>
            value === null || value === undefined || (Number.isFinite(value) && value >= 0.05 && value <= 1)
              ? true
              : 'Opacity must be between 0.05 and 1.',
        },
        {
          name: 'padding',
          type: 'number',
          label: 'Edge spacing (px)',
          defaultValue: 16,
          min: 0,
          max: 500,
          admin: {
            condition: (_, siblingData) => siblingData?.enabled === true,
          },
          validate: (value: number | null | undefined) =>
            value === null || value === undefined || (Number.isSafeInteger(value) && value >= 0 && value <= 500)
              ? true
              : 'Edge spacing must be an integer between 0 and 500.',
        },
        {
          name: 'text',
          type: 'text',
          label: 'Watermark text',
          admin: {
            condition: (_, siblingData) => siblingData?.enabled === true && siblingData?.type === 'text',
          },
          validate: (value: unknown, { siblingData }: { siblingData?: unknown }) => {
            const watermark = siblingData as { enabled?: boolean; type?: string }
            if (watermark.enabled !== true || watermark.type !== 'text') return true
            return typeof value === 'string' && value.trim().length > 0 && value.length <= 200
              ? true
              : 'Watermark text is required and must contain no more than 200 characters.'
          },
        },
        {
          name: 'textColor',
          type: 'text',
          label: 'Text color (HEX)',
          defaultValue: '#ffffff',
          admin: {
            condition: (_, siblingData) => siblingData?.enabled === true && siblingData?.type === 'text',
          },
          validate: (value: string | null | undefined) =>
            value === null || value === undefined || /^#[0-9a-fA-F]{6}$/.test(value)
              ? true
              : 'Enter a six-digit HEX color, for example #ffffff.',
        },
        {
          name: 'fontSize',
          type: 'number',
          label: 'Text size (px)',
          defaultValue: 32,
          min: 8,
          max: 256,
          admin: {
            condition: (_, siblingData) => siblingData?.enabled === true && siblingData?.type === 'text',
          },
          validate: (value: number | null | undefined) =>
            value === null || value === undefined || (Number.isSafeInteger(value) && value >= 8 && value <= 256)
              ? true
              : 'Text size must be an integer between 8 and 256.',
        },
        {
          name: 'fontWeight',
          type: 'select',
          label: 'Text weight',
          defaultValue: '700',
          options: [
            { label: 'Normal', value: '400' },
            { label: 'Medium', value: '500' },
            { label: 'Semi-bold', value: '600' },
            { label: 'Bold', value: '700' },
            { label: 'Extra-bold', value: '800' },
          ],
          admin: {
            condition: (_, siblingData) => siblingData?.enabled === true && siblingData?.type === 'text',
          },
        },
        {
          name: 'image',
          type: 'relationship',
          relationTo: 'watermark-assets',
          label: 'Watermark image',
          admin: {
            condition: (_, siblingData) => siblingData?.enabled === true && siblingData?.type === 'image',
            description: 'Choose a private PNG, JPEG or WebP file from Watermark assets.',
          },
        },
        {
          name: 'imageWidthPercent',
          type: 'number',
          label: 'Logo width (% of image)',
          defaultValue: 18,
          min: 2,
          max: 50,
          admin: {
            condition: (_, siblingData) => siblingData?.enabled === true && siblingData?.type === 'image',
          },
          validate: (value: number | null | undefined) =>
            value === null || value === undefined || (Number.isFinite(value) && value >= 2 && value <= 50)
              ? true
              : 'Logo width must be between 2 and 50 percent.',
        },
      ],
    },
  ],
}
