'use client'

import React, { useEffect, useState } from 'react'

type PollOption = { id: string; label: string; votes: number }
type PollAppearance = {
  cardStyle?: 'card' | 'plain'
  width?: 'full' | 'compact'
  backgroundColor?: string
  borderColor?: string
  borderWidth?: 'none' | 'thin' | 'medium'
  radius?: 'none' | 'small' | 'medium' | 'large'
  titleColor?: string
  textColor?: string
  optionBackgroundColor?: string
  optionBorderColor?: string
  selectedColor?: string
  buttonColor?: string
  buttonTextColor?: string
  buttonRadius?: 'inherit' | 'rounded' | 'pill' | 'square'
  resultBarColor?: string
  spacing?: 'compact' | 'normal' | 'relaxed'
}
type PollData = {
  id: string
  question: string
  options: PollOption[]
  selectionMode: 'single' | 'multiple'
  allowVoteChange: boolean
  status: 'open' | 'closed'
  canVote: boolean
  hasVoted: boolean
  showResults: boolean
  totalVotes: number
  appearance?: PollAppearance
  message?: string
}

const defaults: Required<PollAppearance> = {
  cardStyle: 'card',
  width: 'full',
  backgroundColor: '',
  borderColor: '',
  borderWidth: 'thin',
  radius: 'medium',
  titleColor: '',
  textColor: '',
  optionBackgroundColor: '',
  optionBorderColor: '',
  selectedColor: '',
  buttonColor: '',
  buttonTextColor: '',
  buttonRadius: 'inherit',
  resultBarColor: '',
  spacing: 'normal',
}

const radiusValues = { none: '0', small: '0.375rem', medium: '0.75rem', large: '1.25rem' }
const spacingValues = { compact: '0.25rem', normal: '0.75rem', relaxed: '1rem' }
// Compact is the baseline; normal and relaxed scale up gently instead of jumping to large gaps.
const optionGapValues = { compact: '0.125rem', normal: '0.25rem', relaxed: '0.375rem' }
const optionPaddingValues = {
  compact: '0.125rem 0.25rem',
  normal: '0.25rem 0.375rem',
  relaxed: '0.375rem 0.5rem',
}
const buttonGapValues = { compact: '0.625rem', normal: '0.75rem', relaxed: '1rem' }
const buttonRadiusValues = { inherit: 'inherit', rounded: '0.5rem', pill: '9999px', square: '0' }

export const PollClient: React.FC<{ pollID: string }> = ({ pollID }) => {
  const [poll, setPoll] = useState<PollData | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const response = await fetch(`/api/public-polls/${encodeURIComponent(pollID)}`, {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось загрузить опрос.')
      setPoll(data as PollData)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка загрузки опроса.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [pollID])

  const toggle = (id: string) => {
    if (!poll) return
    setSelected((current) => poll.selectionMode === 'single'
      ? [id]
      : current.includes(id) ? current.filter((value) => value !== id) : [...current, id])
  }

  const vote = async () => {
    if (!selected.length) {
      setError('Выберите вариант ответа.')
      return
    }
    setSending(true)
    setError('')
    try {
      const response = await fetch(`/api/public-polls/${encodeURIComponent(pollID)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ optionIDs: selected }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Не удалось сохранить голос.')
      setSelected([])
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка отправки голоса.')
    } finally {
      setSending(false)
    }
  }

  if (loading && !poll) return <div className="rounded-lg border p-5">Загрузка опроса…</div>
  if (!poll) return error ? <p role="alert">{error}</p> : null

  const appearance = { ...defaults, ...(poll.appearance || {}) }
  const compact = appearance.width === 'compact'
  const borderWidth = appearance.cardStyle === 'plain' || appearance.borderWidth === 'none' ? 0 : appearance.borderWidth === 'medium' ? 2 : 1
  const rootStyle: React.CSSProperties = {
    boxSizing: 'border-box',
    width: '100%',
    maxWidth: compact ? '680px' : 'none',
    marginInline: compact ? 'auto' : undefined,
    padding: appearance.cardStyle === 'plain' ? 0 : '1.25rem',
    border: borderWidth ? `${borderWidth}px solid ${appearance.borderColor || 'var(--theme-border-color, #e5e7eb)'}` : 'none',
    borderRadius: radiusValues[appearance.radius],
    backgroundColor: appearance.cardStyle === 'plain' ? 'transparent' : appearance.backgroundColor || 'var(--theme-elevation-0, #ffffff)',
    color: appearance.textColor || 'inherit',
  }
  const gap = spacingValues[appearance.spacing]
  const optionGap = optionGapValues[appearance.spacing]
  const optionStyle = (isSelected: boolean): React.CSSProperties => ({
    display: 'flex',
    alignItems: 'flex-start',
    gap: '0.5rem',
    padding: optionPaddingValues[appearance.spacing],
    border: isSelected && appearance.selectedColor
      ? `2px solid ${appearance.selectedColor}`
      : appearance.optionBorderColor ? `1px solid ${appearance.optionBorderColor}` : undefined,
    borderRadius: radiusValues[appearance.radius === 'none' ? 'none' : 'small'],
    backgroundColor: appearance.optionBackgroundColor || 'transparent',
    cursor: sending ? 'default' : 'pointer',
  })

  return (
    <div style={rootStyle}>
      <h2 className="mb-4 text-xl font-semibold" style={{ color: appearance.titleColor || undefined }}>
        {poll.question}
      </h2>
      {poll.message ? <p className="mb-3 text-sm text-muted-foreground">{poll.message}</p> : null}

      {poll.showResults ? (
        <div className="mb-5" style={{ display: 'grid', gap }} aria-live="polite">
          {poll.options.map((option) => {
            const percent = poll.totalVotes ? Math.round(option.votes / poll.totalVotes * 100) : 0
            return (
              <div key={option.id}>
                <div className="mb-1 flex justify-between gap-3 text-sm">
                  <span>{option.label}</span>
                  <span>{percent}% ({option.votes})</span>
                </div>
                <div className="h-2 overflow-hidden rounded bg-muted">
                  <div className="h-full rounded bg-primary" style={{ width: `${percent}%`, backgroundColor: appearance.resultBarColor || undefined }} />
                </div>
              </div>
            )
          })}
          <p className="text-sm text-muted-foreground">Всего проголосовало: {poll.totalVotes}</p>
        </div>
      ) : null}

      {poll.canVote ? (
        <div style={{ display: 'grid', gap: optionGap }}>
          {poll.options.map((option) => {
            const isSelected = selected.includes(option.id)
            return (
              <label key={option.id} style={optionStyle(isSelected)}>
                <input
                  type={poll.selectionMode === 'single' ? 'radio' : 'checkbox'}
                  name={`poll-${pollID}`}
                  checked={isSelected}
                  onChange={() => toggle(option.id)}
                  disabled={sending}
                  className="mt-1"
                  style={{ accentColor: appearance.selectedColor || undefined }}
                />
                <span>{option.label}</span>
              </label>
            )
          })}
          <div style={{ marginTop: buttonGapValues[appearance.spacing] }}>
            <button
              type="button"
              onClick={vote}
              disabled={sending || !selected.length}
              className="rounded-md bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50"
              style={{
                backgroundColor: appearance.buttonColor || undefined,
                color: appearance.buttonTextColor || undefined,
                borderRadius: buttonRadiusValues[appearance.buttonRadius],
              }}
            >
              {sending ? 'Отправка…' : poll.hasVoted ? 'Изменить голос' : 'Голосовать'}
            </button>
          </div>
        </div>
      ) : null}

      {error ? <p role="alert" className="mt-3 text-sm text-destructive">{error}</p> : null}
    </div>
  )
}
