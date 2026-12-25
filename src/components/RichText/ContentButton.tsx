'use client'

import React from 'react'

type Props = {
  fields: Record<string, unknown>
}

type PopupRelation = {
  id?: string | number
  manualTriggerKey?: string | null
}

export default function ContentButton({ fields }: Props) {
  const label = typeof fields.label === 'string' ? fields.label.trim() : ''
  if (!label) return null

  const appearance = fields.appearance === 'secondary' ? 'secondary' : 'primary'
  const className = `payload-content-button payload-content-button--${appearance}`

  if (fields.action === 'popup') {
    const popup = fields.popup
    const relation = popup && typeof popup === 'object' ? popup as PopupRelation : null
    const key = relation?.manualTriggerKey || (typeof relation?.id === 'string' || typeof relation?.id === 'number' ? String(relation.id) : typeof popup === 'string' || typeof popup === 'number' ? String(popup) : '')
    if (!key) return null

    return (
      <span className="my-4 block">
        <button
          type="button"
          className={className}
          onClick={() => window.dispatchEvent(new CustomEvent('izilive:open-popup', { detail: { key } }))}
        >
          {label}
        </button>
      </span>
    )
  }

  const url = typeof fields.url === 'string' ? fields.url.trim() : ''
  const external = url.startsWith('http://') || url.startsWith('https://')
  if (!url || (!url.startsWith('/') && !external) || url.startsWith('//')) return null

  return (
    <span className="my-4 block">
      <a className={className} href={url} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
        {label}
      </a>
    </span>
  )
}
