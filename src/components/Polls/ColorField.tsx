'use client'

import React from 'react'
import { useField } from '@payloadcms/ui'

type Props = { path: string; field?: { label?: string; admin?: { description?: string } } }

const normalizeHex = (value: string) => {
  const trimmed = value.trim()
  if (/^#[0-9a-f]{6}$/i.test(trimmed)) return trimmed
  if (/^#[0-9a-f]{3}$/i.test(trimmed)) {
    return '#' + trimmed.slice(1).split('').map((char) => char + char).join('')
  }
  return ''
}

export default function PollColorField({ path, field }: Props) {
  const { value, setValue } = useField<string>({ path })
  const current = typeof value === 'string' ? value : ''
  const pickerValue = normalizeHex(current) || '#2563eb'

  return (
    <div style={{ display: 'grid', gap: '0.4rem', maxWidth: '24rem' }}>
      {field?.label ? <label htmlFor={path} style={{ fontWeight: 600 }}>{field.label}</label> : null}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
        <input
          aria-label={field?.label ? `Выбрать цвет: ${field.label}` : 'Выбрать цвет'}
          type="color"
          value={pickerValue}
          onChange={(event) => setValue(event.target.value)}
          style={{ width: 44, height: 38, padding: 2, border: '1px solid var(--theme-elevation-300)', borderRadius: 6, background: 'var(--theme-input-bg)' }}
        />
        <input
          id={path}
          type="text"
          value={current}
          maxLength={7}
          placeholder="#2563eb"
          onChange={(event) => setValue(event.target.value)}
          onBlur={() => {
            if (current && !normalizeHex(current)) setValue('')
            else if (current) setValue(normalizeHex(current))
          }}
          style={{ width: 120, padding: '0.55rem 0.7rem', border: '1px solid var(--theme-elevation-300)', borderRadius: 4, background: 'var(--theme-input-bg)', color: 'var(--theme-text)' }}
        />
        <span aria-hidden="true" style={{ width: 24, height: 24, borderRadius: 4, border: '1px solid var(--theme-elevation-300)', background: normalizeHex(current) || 'transparent' }} />
      </div>
      {field?.admin?.description ? <div style={{ color: 'var(--theme-elevation-600)', fontSize: '0.8rem' }}>{field.admin.description}</div> : null}
    </div>
  )
}
