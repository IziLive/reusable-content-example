'use client'

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

type Props = {
  text: string
  tooltip: string
}

type InlinePart = string | { type: 'bold' | 'italic' | 'underline'; content: string }

function parseInline(value: string): InlinePart[] {
  const parts: InlinePart[] = []
  let index = 0

  while (index < value.length) {
    const delimiter = value.startsWith('**', index)
      ? '**'
      : value.startsWith('__', index)
        ? '__'
        : value[index] === '*'
          ? '*'
          : null

    if (!delimiter) {
      const next = value.slice(index).search(/\*|__/)
      if (next === -1) {
        parts.push(value.slice(index))
        break
      }
      if (next > 0) {
        parts.push(value.slice(index, index + next))
        index += next
        continue
      }
      parts.push(value[index])
      index += 1
      continue
    }

    let closing = value.indexOf(delimiter, index + delimiter.length)
    while (
      closing !== -1 &&
      delimiter === '*' &&
      (value[closing - 1] === '*' || value[closing + 1] === '*')
    ) {
      closing = value.indexOf(delimiter, closing + delimiter.length)
    }

    if (closing === -1) {
      parts.push(delimiter)
      index += delimiter.length
      continue
    }

    const type = delimiter === '**' ? 'bold' : delimiter === '__' ? 'underline' : 'italic'
    parts.push({ type, content: value.slice(index + delimiter.length, closing) })
    index = closing + delimiter.length
  }

  return parts
}

function renderInline(value: string, keyPrefix = '') {
  return parseInline(value).map((part, index) => {
    if (typeof part === 'string') return part
    const key = keyPrefix + index
    const children = renderInline(part.content, key + '-')
    if (part.type === 'bold') return <strong key={key}>{children}</strong>
    if (part.type === 'italic') return <em key={key}>{children}</em>
    return <u key={key}>{children}</u>
  })
}

function formatTooltip(value: string) {
  return value.split('\n').map((line, index) => (
    <span key={index}>
      {index > 0 && <br />}
      {renderInline(line, 'line-' + index + '-')}
    </span>
  ))
}

export default function TooltipText({ text, tooltip }: Props) {
  const [isOpen, setIsOpen] = useState(false)
  const [position, setPosition] = useState({ left: 0, top: 0, maxWidth: 320, maxHeight: 480 })
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null)
  const triggerRef = useRef<HTMLSpanElement>(null)
  const bubbleRef = useRef<HTMLSpanElement>(null)
  const tooltipId = useId()

  useEffect(() => {
    setPortalTarget(document.body)
  }, [])

  useLayoutEffect(() => {
    if (!isOpen || !portalTarget || !triggerRef.current || !bubbleRef.current) return

    const updatePosition = () => {
      if (!triggerRef.current || !bubbleRef.current) return

      const trigger = triggerRef.current.getBoundingClientRect()
      const bubbleElement = bubbleRef.current
      const visualViewport = window.visualViewport
      const viewportLeft = visualViewport?.offsetLeft ?? 0
      const viewportTop = visualViewport?.offsetTop ?? 0
      const viewportWidth = visualViewport?.width ?? window.innerWidth
      const viewportHeight = visualViewport?.height ?? window.innerHeight
      const margin = 8
      const gap = 8
      const maxWidth = Math.min(320, Math.max(120, viewportWidth - margin * 2))
      const maxHeight = Math.max(80, viewportHeight - margin * 2)

      bubbleElement.style.maxWidth = maxWidth + 'px'
      bubbleElement.style.maxHeight = maxHeight + 'px'
      const bubble = bubbleElement.getBoundingClientRect()

      const leftEdge = viewportLeft + margin
      const rightEdge = viewportLeft + viewportWidth - margin
      const center = trigger.left + trigger.width / 2
      const left = Math.min(
        Math.max(leftEdge + bubble.width / 2, center),
        rightEdge - bubble.width / 2,
      )
      const spaceAbove = trigger.top - viewportTop
      const spaceBelow = viewportTop + viewportHeight - trigger.bottom
      const placeAbove = spaceAbove >= bubble.height + gap || spaceAbove >= spaceBelow
      const desiredTop = placeAbove
        ? trigger.top - bubble.height - gap
        : trigger.bottom + gap
      const top = Math.min(
        Math.max(viewportTop + margin, desiredTop),
        viewportTop + viewportHeight - bubble.height - margin,
      )

      setPosition({ left, top, maxWidth, maxHeight })
    }

    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    window.visualViewport?.addEventListener('resize', updatePosition)
    window.visualViewport?.addEventListener('scroll', updatePosition)

    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
      window.visualViewport?.removeEventListener('resize', updatePosition)
      window.visualViewport?.removeEventListener('scroll', updatePosition)
    }
  }, [isOpen, portalTarget, tooltip])

  return (
    <>
      <span
        className={'payload-tooltip-text' + (isOpen ? ' is-open' : '')}
        role="button"
        tabIndex={0}
        aria-describedby={tooltipId}
        aria-expanded={isOpen}
        onMouseEnter={() => setIsOpen(true)}
        onMouseLeave={() => setIsOpen(false)}
        onClick={() => setIsOpen((open) => !open)}
        onBlur={() => setIsOpen(false)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            setIsOpen((open) => !open)
          }
          if (event.key === 'Escape') setIsOpen(false)
        }}
        ref={triggerRef}
      >
        <span className="payload-tooltip-text__trigger">{text}</span>
      </span>
      {portalTarget &&
        isOpen &&
        createPortal(
          <span
            className="payload-tooltip-text__bubble is-open"
            id={tooltipId}
            ref={bubbleRef}
            role="tooltip"
            style={{
              left: position.left,
              top: position.top,
              maxWidth: position.maxWidth,
              maxHeight: position.maxHeight,
            }}
          >
            {formatTooltip(tooltip)}
          </span>,
          portalTarget,
        )}
    </>
  )
}
