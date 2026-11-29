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

import { $createTooltipTextNode, $isTooltipTextNode } from './nodes/TooltipTextNode'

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

          const previousTooltip = $isTooltipTextNode(node) ? node.getTooltip() : ''
          const parts = node.splitText(start, end)
          const selectedIndex = start === 0 ? 0 : 1
          const selectedPart = parts[selectedIndex]

          if (!selectedPart) {
            continue
          }

          // Splitting a TextNode can create plain TextNodes. Restore the original
          // tooltip on any unselected fragments before replacing the selected text.
          if (previousTooltip) {
            parts.forEach((part, index) => {
              if (index === selectedIndex || $isTooltipTextNode(part)) {
                return
              }

              const preservedPart = $createTooltipTextNode(
                part.getTextContent(),
                previousTooltip,
              )
              copyTextFormatting(part, preservedPart)
              part.replace(preservedPart)
            })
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
