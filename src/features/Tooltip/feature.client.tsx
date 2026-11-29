'use client'

import {
  $getSelection,
  $isRangeSelection,
  $isTextNode,
} from '@payloadcms/richtext-lexical/lexical'
import {
  createClientFeature,
  toolbarFeatureButtonsGroupWithItems,
} from '@payloadcms/richtext-lexical/client'

import { TooltipTextNode } from './nodes/TooltipTextNode'
import { OPEN_TOOLTIP_DIALOG_COMMAND, TooltipPlugin } from './plugin'

function TooltipIcon() {
  return (
    <span aria-hidden="true" className="text-sm font-semibold">
      ?
    </span>
  )
}

export const TooltipFeatureClient = createClientFeature({
  nodes: [TooltipTextNode],
  plugins: [
    {
      Component: TooltipPlugin,
      position: 'normal',
    },
  ],
  toolbarInline: {
    groups: [
      toolbarFeatureButtonsGroupWithItems([
        {
          ChildComponent: TooltipIcon,
          key: 'tooltip',
          label: () => 'Подсказка',
          isEnabled: ({ selection }) =>
            $isRangeSelection(selection) && !selection.isCollapsed(),
          onSelect: ({ editor }) => {
            let ranges: Array<{ key: string; start: number; end: number }> = []
            let currentTooltip = ''

            editor.getEditorState().read(() => {
              const selection = $getSelection()

              if (!$isRangeSelection(selection) || selection.isCollapsed()) {
                return
              }

              const startPoint = selection.isBackward()
                ? selection.focus
                : selection.anchor
              const endPoint = selection.isBackward()
                ? selection.anchor
                : selection.focus

              ranges = selection.getNodes().flatMap((node) => {
                if (!$isTextNode(node)) {
                  return []
                }

                const key = node.getKey()
                const textLength = node.getTextContentSize()
                const start = key === startPoint.key ? startPoint.offset : 0
                const end = key === endPoint.key ? endPoint.offset : textLength

                return end > start ? [{ key, start, end }] : []
              })

              const selectedTooltipNodes = selection
                .getNodes()
                .filter((node): node is TooltipTextNode => node instanceof TooltipTextNode)

              if (
                selectedTooltipNodes.length > 0 &&
                selectedTooltipNodes.every(
                  (node) => node.getTooltip() === selectedTooltipNodes[0].getTooltip(),
                )
              ) {
                currentTooltip = selectedTooltipNodes[0].getTooltip()
              }
            })

            if (ranges.length > 0) {
              editor.dispatchCommand(OPEN_TOOLTIP_DIALOG_COMMAND, {
                ranges,
                tooltip: currentTooltip,
              })
            }
          },
          order: 20,
        },
      ]),
    ],
  },
})
