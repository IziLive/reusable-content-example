'use client'

import React, { useEffect, useState } from 'react'
import { useDocumentInfo } from '@payloadcms/ui'

type Results = {
  question: string
  totalVoters: number
  selectionMode: 'single' | 'multiple'
  options: { id: string; label: string; votes: number; percent: number }[]
}

export default function PollResultsField() {
  const { id } = useDocumentInfo()
  const [results, setResults] = useState<Results | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!id) return
    let cancelled = false
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const response = await fetch(`/api/public-polls/${encodeURIComponent(String(id))}/admin-results`, {
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Failed to load results.')
        if (!cancelled) setResults(data as Results)
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Error loading results.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => { cancelled = true }
  }, [id])

  if (!id) return <p>Save the poll to view its statistics.</p>
  if (loading && !results) return <p>Loading results…</p>
  if (error) return <p role="alert">{error}</p>
  if (!results) return <p>Statistics are not available yet.</p>

  return (
    <div>
      <div style={{ marginBottom: '1rem', fontWeight: 600 }}>
        Total participants: {results.totalVoters}
      </div>
      <div style={{ display: 'grid', gap: '1rem' }}>
        {results.options.map((option) => (
          <div key={option.id}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', marginBottom: '.35rem' }}>
              <span>{option.label}</span>
              <strong>{option.votes} ({option.percent}%)</strong>
            </div>
            <div style={{ height: 8, overflow: 'hidden', borderRadius: 8, background: 'var(--theme-elevation-150)' }}>
              <div style={{ width: `${Math.min(option.percent, 100)}%`, height: '100%', background: 'var(--theme-success-500)' }} />
            </div>
          </div>
        ))}
      </div>
      {results.selectionMode === 'multiple' ? (
        <p style={{ marginTop: '1rem', color: 'var(--theme-elevation-600)' }}>
          When multiple options can be selected, the percentages may add up to more than 100%.
        </p>
      ) : null}
    </div>
  )
}
