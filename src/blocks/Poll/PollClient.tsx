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

export const PollClient: React.FC<{ pollID: string }> = ({ pollID }) => {
  const [poll, setPoll] = useState<PollData | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const response = await fetch(`/api/polls/${encodeURIComponent(pollID)}`, {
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
      const response = await fetch(`/api/polls/${encodeURIComponent(pollID)}`, {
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

  return (
    <div className="rounded-lg border p-5">
      <h2 className="mb-4 text-xl font-semibold">{poll.question}</h2>
      {poll.message ? <p className="mb-3 text-sm text-muted-foreground">{poll.message}</p> : null}
      {poll.showResults ? (
        <div className="space-y-4" aria-live="polite">
          {poll.options.map((option) => {
            const percent = poll.totalVotes ? Math.round(option.votes / poll.totalVotes * 100) : 0
            return (
              <div key={option.id}>
                <div className="mb-1 flex justify-between gap-3 text-sm">
                  <span>{option.label}</span>
                  <span>{percent}% ({option.votes})</span>
                </div>
                <div className="h-2 overflow-hidden rounded bg-muted">
                  <div className="h-full rounded bg-primary" style={{ width: `${percent}%` }} />
                </div>
              </div>
            )
          })}
          <p className="text-sm text-muted-foreground">Всего голосов: {poll.totalVotes}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {poll.options.map((option) => (
            <label key={option.id} className="flex cursor-pointer items-start gap-3">
              <input
                type={poll.selectionMode === 'single' ? 'radio' : 'checkbox'}
                name={`poll-${pollID}`}
                checked={selected.includes(option.id)}
                onChange={() => toggle(option.id)}
                disabled={!poll.canVote || sending}
                className="mt-1"
              />
              <span>{option.label}</span>
            </label>
          ))}
          {poll.canVote ? (
            <button type="button" onClick={vote} disabled={sending || !selected.length} className="rounded-md bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50">
              {sending ? 'Отправка…' : poll.hasVoted ? 'Изменить голос' : 'Голосовать'}
            </button>
          ) : null}
        </div>
      )}
      {error ? <p role="alert" className="mt-3 text-sm text-destructive">{error}</p> : null}
    </div>
  )
}
