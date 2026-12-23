'use client'

import React, { useEffect, useRef } from 'react'
import type { ResolvedContentProtection } from '@/blocks/Content/Component'

type Props = {
  settings: ResolvedContentProtection
  children: React.ReactNode
}

export default function ContentProtectionClient({ settings, children }: Props) {
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return

    const previousUserSelect = root.style.userSelect
    if (settings.disableTextSelection) root.style.userSelect = 'none'

    const isEditableTarget = (target: EventTarget | null) =>
      target instanceof HTMLElement &&
      Boolean(target.closest('input, textarea, select, [contenteditable="true"], [role="textbox"]'))

    const handleCopy = (event: ClipboardEvent) => {
      if (isEditableTarget(event.target)) return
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

      const selection = window.getSelection()?.toString()
      if (!selection || !event.clipboardData) return

      event.preventDefault()
      const sourceUrl = settings.sourceUrl || window.location.href
      const source = `${settings.sourceLinkLabel} ${sourceUrl}`
      const escapedLabel = settings.sourceLinkLabel
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
      const escapedURL = sourceUrl.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      const escapedSelection = selection
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br>')
      event.clipboardData.setData('text/plain', `${selection}\n\n${source}`)
      event.clipboardData.setData(
        'text/html',
        `<div>${escapedSelection}</div><p>${escapedLabel} <a href="${escapedURL}">${escapedURL}</a></p>`,
      )
    }

    const handleContextMenu = (event: MouseEvent) => {
      if (isEditableTarget(event.target)) return
      const target = event.target
      const isImage = target instanceof Element && Boolean(target.closest('img'))
      if (settings.blockContextMenu || (settings.protectImages && settings.blockImageContextMenu && isImage)) {
        event.preventDefault()
      }
    }

    const handleDragStart = (event: DragEvent) => {
      if (!settings.protectImages || !settings.preventImageDrag) return
      const target = event.target
      if (target instanceof Element && target.closest('img')) event.preventDefault()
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

  return <div ref={rootRef}>{children}</div>
}
