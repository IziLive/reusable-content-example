'use client'

import { useId, useState } from 'react'

type Props = {
  text: string
  tooltip: string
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
        {tooltip}
      </span>
    </span>
  )
}
