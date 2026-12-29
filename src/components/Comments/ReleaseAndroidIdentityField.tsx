'use client'

import React, { useState } from 'react'
import { useDocumentInfo, useField } from '@payloadcms/ui'

type ReleaseResponse = {
  released?: boolean
  displayName?: string
  error?: string
}

export default function ReleaseAndroidIdentityField() {
  const { id } = useDocumentInfo()
  const { value: installationId } = useField<string>({
    path: 'installationId',
  })

  const [loading, setLoading] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)

  const release = async () => {
    if (!id || typeof installationId !== 'string' || !installationId || loading) return

    setLoading(true)
    setMessage('')
    setError(false)

    try {
      const response = await fetch(
        `/api/admin/comments/${encodeURIComponent(String(id))}/release-android-name`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        },
      )

      const data = (await response.json()) as ReleaseResponse

      if (!response.ok) {
        throw new Error(data.error || 'Не удалось освободить имя.')
      }

      setConfirming(false)

      if (data.released) {
        setMessage(
          `Имя «${data.displayName || 'автора'}» освобождено. Комментарии не изменены.`,
        )
      } else {
        setMessage(
          'Активная привязка имени не найдена. Возможно, она уже освобождена.',
        )
      }
    } catch (e) {
      setError(true)
      setMessage(
        e instanceof Error ? e.message : 'Ошибка освобождения имени.',
      )
    } finally {
      setLoading(false)
    }
  }

  if (!id) {
    return <p>Сначала сохраните комментарий.</p>
  }

  if (typeof installationId !== 'string' || !installationId) {
    return (
      <div className="field-type">
        <p>У комментария нет идентификатора браузера или установки.</p>
      </div>
    )
  }

  return (
    <div className="field-type">
      <label className="field-label">Привязка имени автора</label>
      <p style={{ marginBottom: '0.75rem' }}>
        Освобождает имя для использования в другом браузере или на другом
        устройстве. Текст и автор уже созданных комментариев не изменяются.
      </p>

      {!confirming ? (
        <button
          type="button"
          className="btn btn--style-secondary"
          style={{ minHeight: '44px', minWidth: '220px', padding: '0 1.25rem' }}
          disabled={loading}
          onClick={() => {
            setMessage('')
            setError(false)
            setConfirming(true)
          }}
        >
          Освободить имя автора
        </button>
      ) : (
        <div
          style={{
            padding: '1rem',
            border: '1px solid var(--theme-elevation-300)',
            borderRadius: '4px',
          }}
        >
          <p style={{ marginTop: 0 }}>
            Освободить привязку этого имени? После этого имя можно будет
            закрепить за другим браузером или устройством. Существующие
            комментарии останутся без изменений.
          </p>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn--style-primary"
              style={{ minHeight: '44px', minWidth: '160px', padding: '0 1.25rem' }}
              disabled={loading}
              onClick={() => void release()}
            >
              {loading ? 'Освобождение…' : 'Да, освободить'}
            </button>
            <button
              type="button"
              className="btn btn--style-secondary"
              style={{ minHeight: '44px', minWidth: '110px', padding: '0 1.25rem' }}
              disabled={loading}
              onClick={() => setConfirming(false)}
            >
              Отмена
            </button>
          </div>
        </div>
      )}

      {message ? (
        <p
          role={error ? 'alert' : 'status'}
          style={{
            marginTop: '0.75rem',
            color: error ? 'var(--theme-error-500)' : 'var(--theme-success-500)',
          }}
        >
          {message}
        </p>
      ) : null}
    </div>
  )
}