'use client'

import React, { useEffect, useState } from 'react'

type PollOption = { id: string; label: string; votes: number }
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
  message?: string
}

const spacing = '0.25rem'
const optionGap = '0.125rem'
const optionPadding = '0.125rem 0.25rem 0.125rem 0.5rem'
const buttonGap = '0.625rem'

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

  if (loading && !poll) return <div className="rounded-lg border border-border bg-card p-5 text-foreground" style={{ borderRadius: '0.4rem' }}>Загрузка опроса…</div>
  if (!poll) return error ? <p role="alert" className="text-destructive">{error}</p> : null

  return (
    <div className="w-full rounded-lg border border-border bg-card p-5 text-foreground" style={{ borderRadius: '0.4rem' }}>
      <h2 className="poll-question mb-4 text-xl font-semibold text-foreground">
        {poll.question}
      </h2>
      {poll.message ? <p className="mb-3 text-sm text-muted-foreground">{poll.message}</p> : null}

      {poll.showResults ? (
        <div className="mb-5" style={{ display: 'grid', gap: spacing }} aria-live="polite">
          {poll.options.map((option) => {
            const percent = poll.totalVotes ? Math.round(option.votes / poll.totalVotes * 100) : 0
            return (
              <div key={option.id}>
                <div className="mb-1 flex justify-between gap-3 text-sm text-foreground">
                  <span>{option.label}</span>
                  <span>{percent}% ({option.votes})</span>
                </div>
                <div className="h-2 overflow-hidden rounded bg-muted">
                  <div className="h-full rounded bg-primary" style={{ width: `${percent}%` }} />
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
              <label
                key={option.id}
                className="flex cursor-pointer items-start gap-2 rounded border border-border bg-background px-1 py-1 text-foreground"
                style={{ padding: optionPadding, cursor: sending ? 'default' : 'pointer', borderRadius: '0.4rem' }}
              >
                <input
                  type={poll.selectionMode === 'single' ? 'radio' : 'checkbox'}
                  name={`poll-${pollID}`}
                  checked={isSelected}
                  onChange={() => toggle(option.id)}
                  disabled={sending}
                  className="mt-1 accent-primary"
                />
                <span>{option.label}</span>
              </label>
            )
          })}
          <div style={{ marginTop: buttonGap }}>
            <button
              type="button"
              onClick={vote}
              disabled={sending || !selected.length}
              className="rounded-md bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50"
              style={{ borderRadius: '0.4rem' }}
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
