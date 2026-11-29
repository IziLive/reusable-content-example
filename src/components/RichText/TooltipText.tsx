'use client'

import { useId, useState } from 'react'

type Props = {
  text: string
  tooltip: string
}

function formatInline(value: string) {
  const pattern = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*)/g
  const parts = value.split(pattern)

  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index}>{part.slice(2, -2)}</strong>
    }

    if (part.startsWith('__') && part.endsWith('__')) {
      return <u key={index}>{part.slice(2, -2)}</u>
    }

    if (part.startsWith('*') && part.endsWith('*')) {
      return <em key={index}>{part.slice(1, -1)}</em>
    }

    return part
  })
}

function formatTooltip(value: string) {
  return value.split('\n').map((line, index) => (
    <span key={index}>
      {index > 0 && <br />}
      {formatInline(line)}
    </span>
  ))
}

export default function TooltipText({ text, tooltip }: Props) {
  const [isOpen, setIsOpen] = useState(false)
  const tooltipId = useId()

  return (
    <span
      className={`payload-tooltip-text${isOpen ? ' is-open' : ''}`}
      role="button"
      tabIndex={0}
      aria-describedby={tooltipId}
      aria-expanded={isOpen}
      onClick={() => setIsOpen((open) => !open)}
      onBlur={() => setIsOpen(false)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          setIsOpen((open) => !open)
        }

        if (event.key === 'Escape') {
          setIsOpen(false)
        }
      }}
    >
      <span className="payload-tooltip-text__trigger">{text}</span>
      <span className="payload-tooltip-text__bubble" id={tooltipId} role="tooltip">
        {formatTooltip(tooltip)}
      </span>
    </span>
  )
}
