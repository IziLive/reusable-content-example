import type { CollectionConfig } from 'payload'

import { authenticated } from '../access/authenticated'

export const Comments: CollectionConfig = {
  slug: 'comments',
  admin: {
    useAsTitle: 'authorName',
    defaultColumns: ['authorName', 'body', 'page', 'status', 'moderationReason', 'createdAt'],
    listSearchableFields: ['authorName', 'body'],
    group: 'Engagement',
    description: 'Comment moderation queue. Use the Pending status filter to review submitted messages. The list shows the comment, page, and automated moderation reason. Email addresses are visible to administrators only.',
  },
  access: {
    read: ({ req }) =>
      req.user ? true : { status: { equals: 'published' } },
    create: () => false,
    update: authenticated,
    delete: authenticated,
  },
  fields: [
    {
      name: 'page',
      type: 'relationship',
      label: 'Page',
      relationTo: 'pages',
      required: true,
      index: true,
    },
    {
      name: 'parent',
      type: 'relationship',
      label: 'Reply to comment',
      relationTo: 'comments',
      admin: {
        description: 'The parent comment, if this is a reply.',
        components: {
          Cell: '@/components/Comments/ParentCell',
        },
      },
    },
    {
      name: 'installationId',
      type: 'text',
      label: 'App installation ID',
      index: true,
      access: {
        read: ({ req }) => Boolean(req.user),
      },
      admin: {
        hidden: true,
        description: 'Internal identifier of the app installation.',
      },
    },
    {
      name: 'authorName',
      type: 'text',
      label: 'Name or nickname',
      required: true,
      maxLength: 60,
    },
    {
      name: 'email',
      type: 'email',
      label: 'Email (private)',
      access: {
        read: ({ req }) => Boolean(req.user),
      },
      admin: {
        description: 'Optional. Not visible to site visitors.',
      },
    },
    {
      name: 'body',
      type: 'textarea',
      label: 'Comment text',
      required: true,
      maxLength: 2000,
    },
    {
      name: 'moderationReason',
      type: 'text',
      label: 'Moderation reason',
      admin: {
        readOnly: true,
        description: 'Automatically populated when a comment is submitted.',
        components: {
          Cell: '@/components/Comments/ModerationReasonCell',
        },
      },
    },
    {
      name: 'status',
      type: 'select',
      label: 'Status',
      required: true,
      defaultValue: 'pending',
      options: [
        { label: 'Published', value: 'published' },
        { label: 'Pending', value: 'pending' },
        { label: 'Rejected', value: 'rejected' },
        { label: 'Removed', value: 'removed' },
      ],
      index: true,
    },
    {
      name: 'androidIdentityAction',
      type: 'ui',
      label: 'Привязка имени автора',
      admin: {
        components: {
          Field: '@/components/Comments/ReleaseAndroidIdentityField',
        },
      },
    },
  ],
  timestamps: true,
}