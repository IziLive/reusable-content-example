'use client'

import React, { useEffect, useRef } from 'react'
import type { ResolvedContentProtection } from '@/blocks/Content/Component'

type Props = {
  settings: ResolvedContentProtection
  children: React.ReactNode
}

const getProtectionBoundary = (target: EventTarget | Node | null): HTMLElement | null => {
  const element =
    target instanceof Element
      ? target
      : target instanceof Node
        ? target.parentElement
        : null

  return element?.closest<HTMLElement>('[data-content-protection-boundary]') ?? null
}

export default function ContentProtectionClient({ settings, children }: Props) {
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return

    const previousUserSelect = root.style.userSelect
    const parentBoundary = root.parentElement?.closest('[data-content-protection-boundary]')

    if (settings.disableTextSelection) {
      root.style.userSelect = 'none'
    } else if (parentBoundary) {
      root.style.userSelect = 'text'
    }

    const isEditableTarget = (target: EventTarget | null) =>
      target instanceof HTMLElement &&
      Boolean(target.closest('input, textarea, select, [contenteditable="true"], [role="textbox"]'))

    const isNestedBoundary = (target: EventTarget | Node | null) => {
      const boundary = getProtectionBoundary(target)
      return boundary !== null && boundary !== root
    }

    const handleCopy = (event: ClipboardEvent) => {
      if (isEditableTarget(event.target)) return

      const selection = window.getSelection()
      const selectionBoundary = getProtectionBoundary(selection?.anchorNode ?? null)

      if (isNestedBoundary(event.target) || isNestedBoundary(selectionBoundary)) return

      const copyTarget = event.target

      if (settings.protectImages && copyTarget instanceof Element && copyTarget.closest('img')) {
        event.preventDefault()
        return
      }

      if (settings.textMode === 'block') {
        event.preventDefault()
        return
      }

      if (settings.textMode !== 'append-source') return

      const selectedText = selection?.toString()
      if (!selectedText || !event.clipboardData) return

      event.preventDefault()

      const sourceUrl = settings.sourceUrl || window.location.href
      const source = `${settings.sourceLinkLabel} ${sourceUrl}`

      const escapedLabel = settings.sourceLinkLabel
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')

      const escapedURL = sourceUrl
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')

      const escapedSelection = selectedText
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br>')

      event.clipboardData.setData('text/plain', `${selectedText}\n\n${source}`)
      event.clipboardData.setData(
        'text/html',
        `<div>${escapedSelection}</div><p>${escapedLabel} <a href="${escapedURL}">${escapedURL}</a></p>`,
      )
    }

    const handleContextMenu = (event: MouseEvent) => {
      if (isEditableTarget(event.target)) return
      if (isNestedBoundary(event.target)) return

      const target = event.target
      const isImage = target instanceof Element && Boolean(target.closest('img'))

      if (
        settings.blockContextMenu ||
        (settings.protectImages && settings.blockImageContextMenu && isImage)
      ) {
        event.preventDefault()
      }
    }

    const handleDragStart = (event: DragEvent) => {
      if (isNestedBoundary(event.target)) return
      if (!settings.protectImages || !settings.preventImageDrag) return

      const target = event.target
      if (target instanceof Element && target.closest('img')) {
        event.preventDefault()
      }
    }

    root.addEventListener('copy', handleCopy, true)
    root.addEventListener('contextmenu', handleContextMenu, true)
    root.addEventListener('dragstart', handleDragStart, true)

    return () => {
      root.removeEventListener('copy', handleCopy, true)
      root.removeEventListener('contextmenu', handleContextMenu, true)
      root.removeEventListener('dragstart', handleDragStart, true)
      root.style.userSelect = previousUserSelect
    }
  }, [settings])

  return (
    <div ref={rootRef} data-content-protection-boundary="">
      {children}
    </div>
  )
}