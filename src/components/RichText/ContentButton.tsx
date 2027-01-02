'use client'

import React from 'react'

type Props = {
  fields: Record<string, unknown>
}

export default function ContentButton({ fields }: Props) {
  const label = typeof fields.label === 'string' ? fields.label.trim() : ''
  if (!label) return null

  const appearance = fields.appearance === 'secondary' ? 'secondary' : 'primary'
  const className = `payload-content-button payload-content-button--${appearance}`

  if (fields.action === 'cookieSettings') {
    return (
      <span className="my-4 block">
        <button
          type="button"
          className={className}
          onClick={() => window.dispatchEvent(new CustomEvent('izilive:open-cookie-settings'))}
        >
          {label}
        </button>
      </span>
    )
  }
  if (fields.action === 'popup') {
    const popup = fields.popup
    const relation = popup && typeof popup === 'object' ? popup as { id?: string | number } : null
    const id = relation?.id ?? (typeof popup === 'string' || typeof popup === 'number' ? popup : null)
    if (id == null) return null

    return (
      <span className="my-4 block">
        <button
          type="button"
          className={className}
          onClick={() => window.dispatchEvent(new CustomEvent('izilive:open-popup', { detail: { id: String(id) } }))}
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
