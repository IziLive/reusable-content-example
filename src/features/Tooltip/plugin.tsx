'use client'

import type { LexicalCommand, TextNode } from '@payloadcms/richtext-lexical/lexical'
import type { PluginComponent } from '@payloadcms/richtext-lexical'

import {
  $createTextNode,
  $getNodeByKey,
  COMMAND_PRIORITY_EDITOR,
  createCommand,
} from '@payloadcms/richtext-lexical/lexical'
import { useLexicalComposerContext } from '@payloadcms/richtext-lexical/lexical/react/LexicalComposerContext'
import { useEffect, useRef, useState } from 'react'

import { $createTooltipTextNode, $isTooltipTextNode } from './nodes/TooltipTextNode'

type TooltipRange = {
  key: string
  start: number
  end: number
}

type TooltipDialogPayload = {
  ranges: TooltipRange[]
  tooltip: string
}

type ApplyTooltipPayload = TooltipDialogPayload

export const OPEN_TOOLTIP_DIALOG_COMMAND: LexicalCommand<TooltipDialogPayload> =
  createCommand('OPEN_TOOLTIP_DIALOG_COMMAND')

export const APPLY_TOOLTIP_COMMAND: LexicalCommand<ApplyTooltipPayload> =
  createCommand('APPLY_TOOLTIP_COMMAND')

function copyTextFormatting(source: TextNode, target: TextNode): void {
  target.setFormat(source.getFormat())
  target.setDetail(source.getDetail())
  target.setMode(source.getMode())
  target.setStyle(source.getStyle())
}

function TooltipDialog({
  initialValue,
  onCancel,
  onSave,
}: {
  initialValue: string
  onCancel: () => void
  onSave: (value: string) => void
}) {
  const [value, setValue] = useState(initialValue)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const insertFormatting = (marker: string) => {
    const textarea = textareaRef.current
    if (!textarea) return

    const start = textarea.selectionStart
    const end = textarea.selectionEnd
    const selected = value.slice(start, end)
    const replacement = selected
      ? marker + selected + marker
      : marker + 'текст' + marker
    const nextValue = value.slice(0, start) + replacement + value.slice(end)

    setValue(nextValue)
    requestAnimationFrame(() => {
      textarea.focus()
      const selectionStart = start + marker.length
      textarea.setSelectionRange(
        selectionStart,
        selectionStart + (selected ? selected.length : 5),
      )
    })
  }

  return (
    <div className="payload-tooltip-editor__backdrop" role="presentation" onMouseDown={onCancel}>
      <section
        aria-labelledby="payload-tooltip-editor-title"
        aria-modal="true"
        className="payload-tooltip-editor"
        role="dialog"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 id="payload-tooltip-editor-title" className="payload-tooltip-editor__title">
          Текст подсказки
        </h2>
        <div className="payload-tooltip-editor__toolbar" aria-label="Форматирование">
          <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => insertFormatting('**')}>
            <strong>Ж</strong>
          </button>
          <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => insertFormatting('*')}>
            <em>К</em>
          </button>
          <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => insertFormatting('__')}>
            <u>Ч</u>
          </button>
        </div>
        <textarea
          ref={textareaRef}
          autoFocus
          className="payload-tooltip-editor__textarea"
          onChange={(event) => setValue(event.target.value)}
          placeholder="Введите пояснение. Можно использовать переносы строк."
          rows={7}
          value={value}
        />
        <p className="payload-tooltip-editor__hint">
          Выделите текст и нажмите Ж, К или Ч для форматирования.
        </p>
        <div className="payload-tooltip-editor__actions">
          <button type="button" className="payload-tooltip-editor__cancel" onClick={onCancel}>
            Отмена
          </button>
          <button type="button" className="payload-tooltip-editor__save" onClick={() => onSave(value)}>
            Сохранить
          </button>
        </div>
      </section>
    </div>
  )
}

export const TooltipPlugin: PluginComponent = () => {
  const [editor] = useLexicalComposerContext()
  const [dialog, setDialog] = useState<TooltipDialogPayload | null>(null)

  useEffect(() => {
    const unregisterOpen = editor.registerCommand(
      OPEN_TOOLTIP_DIALOG_COMMAND,
      (payload) => {
        setDialog(payload)
        return true
      },
      COMMAND_PRIORITY_EDITOR,
    )

    const unregisterApply = editor.registerCommand(
      APPLY_TOOLTIP_COMMAND,
      ({ ranges, tooltip }) => {
        for (const range of ranges) {
          const node = $getNodeByKey(range.key)

          if (!$isTooltipTextNode(node) && !(node && 'getTextContentSize' in node)) {
            continue
          }
          if (!node || typeof (node as TextNode).getTextContentSize !== 'function') {
            continue
          }

          const textNode = node as TextNode
          const textLength = textNode.getTextContentSize()
          const start = Math.max(0, Math.min(range.start, textLength))
          const end = Math.max(start, Math.min(range.end, textLength))

          if (end <= start) continue

          const previousTooltip = $isTooltipTextNode(textNode) ? textNode.getTooltip() : ''
          const parts = textNode.splitText(start, end)
          const selectedIndex = start === 0 ? 0 : 1
          const selectedPart = parts[selectedIndex]

          if (!selectedPart) continue

          if (previousTooltip) {
            parts.forEach((part, index) => {
              if (index === selectedIndex || $isTooltipTextNode(part)) return

              const preservedPart = $createTooltipTextNode(part.getTextContent(), previousTooltip)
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

    return () => {
      unregisterOpen()
      unregisterApply()
    }
  }, [editor])

  if (!dialog) return null

  return (
    <TooltipDialog
      initialValue={dialog.tooltip}
      onCancel={() => setDialog(null)}
      onSave={(tooltip) => {
        editor.dispatchCommand(APPLY_TOOLTIP_COMMAND, {
          ranges: dialog.ranges,
          tooltip: tooltip.trim(),
        })
        setDialog(null)
      }}
    />
  )
}
