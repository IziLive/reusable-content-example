'use client'

import type { LexicalCommand, TextNode } from '@payloadcms/richtext-lexical/lexical'
import type { PluginComponent } from '@payloadcms/richtext-lexical'

import {
  $createTextNode,
  $getNodeByKey,
  $getSelection,
  $isRangeSelection,
  $isTextNode,
  COMMAND_PRIORITY_EDITOR,
  createCommand,
} from '@payloadcms/richtext-lexical/lexical'
import { useLexicalComposerContext } from '@payloadcms/richtext-lexical/lexical/react/LexicalComposerContext'
import { useEffect } from 'react'

import { $createTooltipTextNode } from './nodes/TooltipTextNode'

type TooltipRange = {
  key: string
  start: number
  end: number
}

type ApplyTooltipPayload = {
  ranges: TooltipRange[]
  tooltip: string
}

export const APPLY_TOOLTIP_COMMAND: LexicalCommand<ApplyTooltipPayload> =
  createCommand('APPLY_TOOLTIP_COMMAND')

function copyTextFormatting(source: TextNode, target: TextNode): void {
  target.setFormat(source.getFormat())
  target.setDetail(source.getDetail())
  target.setMode(source.getMode())
  target.setStyle(source.getStyle())
}

export const TooltipPlugin: PluginComponent = () => {
  const [editor] = useLexicalComposerContext()

  useEffect(() => {
    return editor.registerCommand(
      APPLY_TOOLTIP_COMMAND,
      ({ ranges, tooltip }) => {
        for (const range of ranges) {
          const node = $getNodeByKey(range.key)

          if (!$isTextNode(node)) {
            continue
          }

          const textLength = node.getTextContentSize()
          const start = Math.max(0, Math.min(range.start, textLength))
          const end = Math.max(start, Math.min(range.end, textLength))

          if (end <= start) {
            continue
          }

          const parts = node.splitText(start, end)
          const selectedPart = parts[start === 0 ? 0 : 1]

          if (!selectedPart) {
            continue
          }

          const replacement = tooltip
            ? $createTooltipTextNode(selectedPart.getTextContent(), tooltip)
            : $createTextNode(selectedPart.getTextContent())

          copyTextFormatting(selectedPart, replacement)
          selectedPart.replace(replacement)
        }

        return true
      },
      COMMAND_PRIORITY_EDITOR,
    )
  }, [editor])

  return null
}
