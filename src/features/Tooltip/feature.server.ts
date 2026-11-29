import { createNode, createServerFeature } from '@payloadcms/richtext-lexical'

import { TooltipTextNode } from './nodes/TooltipTextNode'

export const TooltipFeature = createServerFeature({
  feature: {
    ClientFeature: './features/Tooltip/feature.client#TooltipFeatureClient',
    nodes: [
      createNode({
        jsonSchema: () => ({
          type: 'object',
          properties: {
            type: { type: 'string', const: 'tooltipText' },
            version: { type: 'number' },
            text: { type: 'string' },
            format: { type: 'number' },
            detail: { type: 'number' },
            mode: { type: 'string', enum: ['normal', 'token', 'segmented'] },
            style: { type: 'string' },
            tooltip: { type: 'string' },
          },
          required: ['type', 'version', 'text', 'tooltip'],
        }),
        node: TooltipTextNode,
      }),
    ],
  },
  key: 'tooltip',
})
