import type { Block } from 'payload'

import { TooltipFeature } from '@/features/Tooltip/feature.server'
import { richTextStyleConfig } from '@/fields/richTextStyleConfig'

import {
  AlignFeature,
  BlocksFeature,
  TableFeature,
  TextStateFeature,
  FixedToolbarFeature,
  HeadingFeature,
  InlineToolbarFeature,
  UploadFeature,
  RelationshipFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'

export const InfoCallout: Block = {
  slug: 'infoCallout',
  labels: {
    singular: 'Info callout',
    plural: 'Info callouts',
  },
  fields: [
    {
      name: 'preset',
      type: 'select',
      label: 'Preset style',
      defaultValue: 'blue',
      options: [
        { label: 'Blue', value: 'blue' },
        { label: 'Yellow', value: 'amber' },
        { label: 'Green', value: 'green' },
        { label: 'Red', value: 'rose' },
        { label: 'Neutral', value: 'neutral' },
        { label: 'Custom style', value: 'custom' },
      ],
    },
    {
      name: 'icon',
      type: 'select',
      label: 'Icon',
      defaultValue: 'lightbulb',
      options: [
        { label: 'Light bulb', value: 'lightbulb' },
        { label: 'Information', value: 'info' },
        { label: 'Warning', value: 'alert' },
        { label: 'Check mark', value: 'check' },
        { label: 'Cross', value: 'x' },
        { label: 'Star', value: 'star' },
        { label: 'Bell', value: 'bell' },
        { label: 'Book', value: 'book' },
        { label: 'Shield', value: 'shield' },
        { label: 'Lightning', value: 'zap' },
        { label: 'Heart', value: 'heart' },
        { label: 'Question', value: 'help' },
        { label: 'No icon', value: 'none' },
      ],
    },
    {
      name: 'iconColor',
      type: 'text',
      label: 'Icon color',
      admin: {
        placeholder: '#2563eb',
        description: 'Optional. HEX color, for example #2563eb.',
      },
    },
    {
      name: 'iconSize',
      type: 'select',
      label: 'Icon size',
      defaultValue: '24',
      options: [
        { label: 'Small', value: '18' },
        { label: 'Regular', value: '24' },
        { label: 'Large', value: '30' },
        { label: 'Extra large', value: '36' },
      ],
    },
    {
      name: 'backgroundColor',
      type: 'text',
      label: 'Background color',
      admin: {
        placeholder: '#eff6ff',
        description: 'Optional. HEX color, for example #eff6ff.',
      },
    },
    {
      name: 'borderColor',
      type: 'text',
      label: 'Border color',
      admin: {
        placeholder: '#bfdbfe',
        description: 'Optional. HEX color, for example #bfdbfe.',
      },
    },
    {
      name: 'accentColor',
      type: 'text',
      label: 'Accent bar color',
      admin: {
        placeholder: '#2563eb',
        description: 'Optional. HEX color, for example #2563eb.',
      },
    },
    {
      name: 'borderWidth',
      type: 'number',
      label: 'Border width',
      min: 0,
      max: 8,
      defaultValue: 1,
      admin: {
        description: 'In pixels. A value of 0 disables the outer border; the accent bar remains.',
      },
    },
    {
      name: 'accentWidth',
      type: 'number',
      label: 'Accent bar width',
      min: 2,
      max: 12,
      defaultValue: 4,
      admin: {
        description: 'In pixels. Independent of the outer border width.',
      },
    },
    {
      name: 'borderStyle',
      type: 'select',
      label: 'Border style',
      defaultValue: 'solid',
      options: [
        { label: 'Solid', value: 'solid' },
        { label: 'Dashed', value: 'dashed' },
        { label: 'Dotted', value: 'dotted' },
      ],
    },
    {
      name: 'accentStyle',
      type: 'select',
      label: 'Accent bar style',
      defaultValue: 'solid',
      options: [
        { label: 'Solid', value: 'solid' },
        { label: 'Gradient', value: 'gradient' },
        { label: 'Striped', value: 'striped' },
      ],
    },
    {
      name: 'radius',
      type: 'number',
      label: 'Corner radius',
      min: 0,
      max: 32,
      defaultValue: 8,
      admin: {
        description: 'In pixels.',
      },
    },
    {
      name: 'title',
      type: 'text',
      label: 'Heading',
    },
    {
      name: 'content',
      type: 'textarea',
      label: 'Message text',
      required: true,
      admin: {
        rows: 4,
      },
    },
  ],
}

const ImageText: Block = {
  slug: 'imageText',
  labels: {
    singular: 'Image and text',
    plural: 'Images and text',
  },
  fields: [
    {
      name: 'image',
      type: 'upload',
      relationTo: 'media',
      required: true,
      label: 'Image',
    },
    {
      name: 'position',
      type: 'select',
      label: 'Image position',
      defaultValue: 'left',
      options: [
        { label: 'Left', value: 'left' },
        { label: 'Right', value: 'right' },
      ],
    },
    {
      name: 'imageWidth',
      type: 'select',
      label: 'Image width',
      defaultValue: '40',
      options: [
        { label: 'One third', value: '33' },
        { label: '40%', value: '40' },
        { label: 'Half', value: '50' },
      ],
    },
    {
      name: 'text',
      type: 'richText',
      label: 'Text beside image',
      required: true,
      editor: lexicalEditor({
        features: ({ defaultFeatures, rootFeatures }) => [
          ...defaultFeatures,
          ...rootFeatures,
          FixedToolbarFeature(),
          InlineToolbarFeature(),
        ],
      }),
    },
  ],
}

const ContentButton: Block = {
  slug: 'contentButton',
  labels: { singular: 'Button', plural: 'Buttons' },
  fields: [
    { name: 'label', type: 'text', label: 'Button label', required: true, maxLength: 80 },
    {
      name: 'action',
      type: 'select',
      label: 'Action',
      defaultValue: 'link',
      required: true,
      options: [
        { label: 'Follow link', value: 'link' },
        { label: 'Open popup', value: 'popup' },
        { label: 'Open cookie settings', value: 'cookieSettings' },
      ],
    },
    {
      name: 'url',
      type: 'text',
      label: 'Link URL',
      admin: {
        condition: (_, siblingData) => siblingData?.action === 'link',
        description: 'An internal path, for example /contacts, or a full external URL.',
      },
    },
    {
      name: 'popup',
      type: 'relationship',
      relationTo: 'popups',
      label: 'Popup',
      admin: { condition: (_, siblingData) => siblingData?.action === 'popup' },
      filterOptions: () => ({ status: { equals: 'published' }, enabled: { equals: true } }),
    },
    {
      name: 'appearance',
      type: 'select',
      label: 'Appearance',
      defaultValue: 'primary',
      options: [
        { label: 'Primary', value: 'primary' },
        { label: 'Secondary', value: 'secondary' },
      ],
    },
  ],
}

const HTMLCode: Block = {
  slug: 'htmlCode',
  labels: {
    singular: 'HTML code',
    plural: 'HTML code',
  },
  fields: [
    {
      name: 'html',
      type: 'textarea',
      label: 'HTML code',
      required: true,
      admin: {
        rows: 16,
        description:
          'HTML is displayed in an isolated, responsive frame. Its height adjusts automatically. Scripts in custom HTML are not executed. Colors and fonts inherit from the site theme by default; explicitly defined styles are preserved.',
      },
    },
  ],
}

export const createContentBlock = (additionalBlocks: Block[] = []): Block => ({
  slug: 'content',
  interfaceName: 'ContentBlock',
  fields: [
    {
      name: 'protection',
      type: 'group',
      label: 'Block protection',
      admin: {
        description: 'Inherits the page settings or defines an exception for this block.',
      },
      fields: [
        {
          name: 'mode',
          type: 'select',
          label: 'Mode',
          defaultValue: 'inherit',
          options: [
            { label: 'Inherit page settings', value: 'inherit' },
            { label: 'Custom settings', value: 'custom' },
            { label: 'Disable protection for this block', value: 'disabled' },
          ],
        },
        {
          name: 'textMode',
          type: 'select',
          label: 'Text copying',
          defaultValue: 'allow',
          options: [
            { label: 'Allow copying', value: 'allow' },
            { label: 'Prevent standard copying', value: 'block' },
            { label: 'Copy with source link', value: 'append-source' },
          ],
          admin: { condition: (_, siblingData) => siblingData?.mode === 'custom' },
        },
        {
          name: 'disableTextSelection',
          type: 'checkbox',
          label: 'Disable text selection',
          defaultValue: false,
          admin: { condition: (_, siblingData) => siblingData?.mode === 'custom' },
        },
        {
          name: 'blockContextMenu',
          type: 'checkbox',
          label: 'Disable the context menu',
          defaultValue: false,
          admin: { condition: (_, siblingData) => siblingData?.mode === 'custom' },
        },
        {
          name: 'protectImages',
          type: 'checkbox',
          label: 'Protect images in this block',
          defaultValue: false,
          admin: { condition: (_, siblingData) => siblingData?.mode === 'custom' },
        },
        {
          name: 'preventImageDrag',
          type: 'checkbox',
          label: 'Prevent image dragging',
          defaultValue: true,
          admin: {
            condition: (_, siblingData) =>
              siblingData?.mode === 'custom' && siblingData?.protectImages === true,
          },
        },
        {
          name: 'blockImageContextMenu',
          type: 'checkbox',
          label: 'Disable the image context menu',
          defaultValue: true,
          admin: {
            condition: (_, siblingData) =>
              siblingData?.mode === 'custom' && siblingData?.protectImages === true,
          },
        },
      ],
    },
    {
      name: 'richText',
      type: 'richText',
      editor: lexicalEditor({
        features: ({ defaultFeatures, rootFeatures }) => {
          return [
            ...defaultFeatures,
            ...rootFeatures,
            TextStateFeature({ state: richTextStyleConfig }),
            RelationshipFeature({ enabledCollections: ['pages', 'categories'] }),
            TooltipFeature(),
            AlignFeature(),
            HeadingFeature({ enabledHeadingSizes: ['h2', 'h3', 'h4'] }),
            BlocksFeature({
              blocks: [
              InfoCallout,
              ImageText,
              ContentButton,
              HTMLCode,
              ...additionalBlocks,
            ],
            }),
            FixedToolbarFeature(),
            InlineToolbarFeature(),
            TableFeature(),
            UploadFeature({
              enabledCollections: ['media'],
              collections: {
                media: {
                  fields: [
                    {
                      name: 'alt',
                      type: 'text',
                    },
                    {
                      name: 'caption',
                      type: 'text',
                    },
                  ],
                },
              },
            }),
          ]
        },
      }),
      label: false,
    },
  ],
})

export const Content = createContentBlock()
