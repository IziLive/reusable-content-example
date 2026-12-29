'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import Script from 'next/script'
import type { FormEvent } from 'react'

type CommentItem = {
  id: string
  authorName: string
  body: string
  createdAt: string
  parent: string | null
}

type CommentsResponse = {
  docs: CommentItem[]
  hasNextPage: boolean
  nextPage: number | null
}

const MAX_LENGTH = 2000
const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || ''

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: {
        sitekey: string
        action: string
        callback: (token: string) => void
        'expired-callback': () => void
        'error-callback': () => void
      }) => string
      reset: (widgetId?: string) => void
      remove: (widgetId?: string) => void
    }
  }
}

export const CommentsClient: React.FC<{ pageID: string; captchaMode: 'turnstile' | 'altcha' | 'off' | 'invalid' }> = ({
  pageID,
  captchaMode,
}) => {
  const [comments, setComments] = useState<CommentItem[]>([])
  const [name, setName] = useState('')
  const [nameLocked, setNameLocked] = useState(false)
  const [identityCookieReady, setIdentityCookieReady] = useState(false)
  const [identityConfirmationOpen, setIdentityConfirmationOpen] = useState(false)
  const [identityCheckComplete, setIdentityCheckComplete] = useState(false)
  const [email, setEmail] = useState('')
  const [body, setBody] = useState('')
  const [replyTo, setReplyTo] = useState<CommentItem | null>(null)
  const [page, setPage] = useState(1)
  const [hasNextPage, setHasNextPage] = useState(false)
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [turnstileToken, setTurnstileToken] = useState('')
  const [altchaReady, setAltchaReady] = useState(false)
  const [website, setWebsite] = useState('')
  const turnstileContainer = useRef<HTMLDivElement>(null)
  const turnstileWidgetID = useRef<string | null>(null)
  const altchaWidget = useRef<HTMLElement & { reset?: () => void; verify?: () => Promise<void> | void }>(null)
  const altchaLocaleLoading = useRef(false)
  const formStartedAt = useRef<number | null>(null)
  const pendingAltchaToken = useRef<string | null>(null)
  const useTurnstile = captchaMode === 'turnstile' && Boolean(TURNSTILE_SITE_KEY)
  const useAltcha = captchaMode === 'altcha'
  const turnstileMisconfigured = captchaMode === 'turnstile' && !TURNSTILE_SITE_KEY

  const loadAltchaLocale = useCallback(() => {
    if (altchaLocaleLoading.current) return
    altchaLocaleLoading.current = true
    const script = document.createElement('script')
    script.type = 'module'
    script.src = '/altcha-ru.js'
    script.onload = () => setAltchaReady(true)
    script.onerror = () => {
      altchaLocaleLoading.current = false
      setError('Не удалось загрузить русскую локализацию проверки.')
    }
    document.head.appendChild(script)
  }, [])

  const mountTurnstile = useCallback(() => {
    if (!useTurnstile || !turnstileContainer.current || !window.turnstile || turnstileWidgetID.current) return
    turnstileWidgetID.current = window.turnstile.render(turnstileContainer.current, {
      sitekey: TURNSTILE_SITE_KEY,
      action: 'comments',
      callback: (token) => setTurnstileToken(token),
      'expired-callback': () => setTurnstileToken(''),
      'error-callback': () => setTurnstileToken(''),
    })
  }, [useTurnstile])

  useEffect(() => {
    formStartedAt.current = performance.now()
    if (useTurnstile && window.turnstile) mountTurnstile()
    return () => {
      if (turnstileWidgetID.current && window.turnstile) {
        window.turnstile.remove(turnstileWidgetID.current)
        turnstileWidgetID.current = null
      }
    }
  }, [mountTurnstile, useTurnstile])

  const loadComments = useCallback(async (pageNumber = 1, append = false) => {
    setLoading(true)
    setError('')
    try {
      const response = await fetch(
        `/api/public-comments?pageID=${encodeURIComponent(pageID)}&page=${pageNumber}`,
        { headers: { Accept: 'application/json' } },
      )
      if (!response.ok) throw new Error('Не удалось загрузить комментарии.')
      const data = (await response.json()) as CommentsResponse
      setComments((current) => append ? [...current, ...data.docs] : data.docs)
      setHasNextPage(data.hasNextPage)
      setPage(pageNumber)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Произошла ошибка.')
    } finally {
      setLoading(false)
    }
  }, [pageID])

  useEffect(() => {
    void loadComments()
  }, [loadComments])

  useEffect(() => {
    let active = true

    const checkIdentityCookie = async () => {
      try {
        // Первый запрос устанавливает cookie, если её ещё нет.
        await fetch('/api/public-comments/identity', {
          headers: { Accept: 'application/json' },
          cache: 'no-store',
          credentials: 'same-origin',
        })

        // Второй запрос проверяет, сохранил ли её браузер.
        const response = await fetch('/api/public-comments/identity', {
          headers: { Accept: 'application/json' },
          cache: 'no-store',
          credentials: 'same-origin',
        })

        if (!response.ok) return

        const result = await response.json() as {
          cookieReady?: boolean
          authorName?: string | null
        }

        if (!active) return

        setIdentityCookieReady(result.cookieReady === true)

        if (result.cookieReady && result.authorName) {
          setName(result.authorName)
          setNameLocked(true)
        }
      } catch {
        // Комментарии остаются доступными даже без cookie.
      } finally {
        if (active) setIdentityCheckComplete(true)
      }
    }

    void checkIdentityCookie()

    return () => {
      active = false
    }
  }, [])

  const sendComment = async (
    identityConsent: boolean,
    altchaToken: string | null,
  ) => {
    setSending(true)
    setIdentityConfirmationOpen(false)

    try {
      const response = await fetch('/api/public-comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          pageID,
          authorName: name.trim(),
          email: email.trim() || undefined,
          body: body.trim(),
          parentID: replyTo?.id,
          captchaToken: useAltcha ? altchaToken : turnstileToken,
          website,
          identityConsent,
          formElapsedMs: formStartedAt.current === null ? 0 : performance.now() - formStartedAt.current,
        }),
      })
      const result = await response.json()

      if (
        response.status === 409 &&
        result.code === 'AUTHOR_NAME_TAKEN'
      ) {
        setName('')
        setNameLocked(false)
        window.alert('Это имя уже занято. Пожалуйста, выберите другое имя.')
        return
      }

      if (!response.ok) throw new Error(result.error || 'Не удалось отправить комментарий.')

      if (typeof result.authorName === 'string' && result.authorName) {
        setName(result.authorName)
        setNameLocked(true)
      }

      setBody('')
      setReplyTo(null)
      setNotice(result.message || 'Комментарий отправлен.')
      await loadComments()
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Произошла ошибка.')
    } finally {
      setSending(false)
      pendingAltchaToken.current = null
      setTurnstileToken('')

      if (useTurnstile && turnstileWidgetID.current && window.turnstile) {
        window.turnstile.reset(turnstileWidgetID.current)
      }

      if (useAltcha && altchaWidget.current) {
        altchaWidget.current.reset?.()
        void altchaWidget.current.verify?.()
      }
    }
  }

  const confirmIdentityAndSend = async () => {
    const token = pendingAltchaToken.current
    pendingAltchaToken.current = null
    await sendComment(true, token)
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setNotice('')

    if (!name.trim() || !body.trim()) {
      setError('Укажите имя и текст комментария.')
      return
    }

    if (captchaMode === 'invalid') {
      setError('Настройки проверки защиты комментариев некорректны. Сообщите администратору сайта.')
      return
    }

    if (turnstileMisconfigured) {
      setError('Проверка Cloudflare не настроена. Сообщите администратору сайта.')
      return
    }

    if (useAltcha && !altchaReady) {
      setError('Проверка ALTCHA ещё загружается. Попробуйте через несколько секунд.')
      return
    }

    const formData = new FormData(event.currentTarget)
    const rawAltchaToken = useAltcha ? formData.get('altcha') : null
    const altchaToken = typeof rawAltchaToken === 'string' ? rawAltchaToken : null

    if (useAltcha && !altchaToken) {
      setError('Пройдите проверку ALTCHA перед отправкой комментария.')
      return
    }

    if (useTurnstile && !turnstileToken) {
      setError('Пройдите проверку Cloudflare перед отправкой комментария.')
      return
    }

    if (!nameLocked && identityCookieReady) {
      pendingAltchaToken.current = altchaToken
      setIdentityConfirmationOpen(true)
      return
    }

    await sendComment(false, altchaToken)
  }

  const roots = comments.filter((comment) => !comment.parent)
  const repliesFor = (id: string) => comments.filter((comment) => comment.parent === id)

  return (
    <div className="comments">
      <div className="comments__list" aria-live="polite">
        {loading && comments.length === 0 ? <p>Загрузка комментариев…</p> : null}
        {roots.map((comment) => (
          <article className="comments__item" key={comment.id}>
            <div className="comments__meta">
              <strong>{comment.authorName}</strong>
              <time dateTime={comment.createdAt}>{new Date(comment.createdAt).toLocaleDateString('ru-RU')}</time>
            </div>
            <p className="comments__body">{comment.body}</p>
            <button className="comments__reply" type="button" onClick={() => setReplyTo(comment)}>Ответить</button>
            {repliesFor(comment.id).map((reply) => (
              <article className="comments__item comments__item--reply" key={reply.id}>
                <div className="comments__meta">
                  <strong>{reply.authorName}</strong>
                  <time dateTime={reply.createdAt}>{new Date(reply.createdAt).toLocaleDateString('ru-RU')}</time>
                </div>
                <p className="comments__body">{reply.body}</p>
              </article>
            ))}
          </article>
        ))}
      </div>

      {hasNextPage ? (
        <button className="comments__more" type="button" disabled={loading} onClick={() => void loadComments(page + 1, true)}>
          {loading ? 'Загрузка…' : 'Показать ещё'}
        </button>
      ) : null}

      {useTurnstile ? <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onLoad={mountTurnstile} /> : null}
      {useAltcha ? <Script src="/altcha.min.js" strategy="afterInteractive" type="module" onReady={loadAltchaLocale} /> : null}
      <form className="comments__form" onSubmit={submit}>
        {replyTo ? <button className="comments__cancel" type="button" onClick={() => setReplyTo(null)}>Отменить ответ</button> : null}
        <div className="comments__honeypot" aria-hidden="true">
          <label htmlFor="comments-website">Не заполняйте это поле</label>
          <input id="comments-website" name="website" value={website} onChange={(event) => setWebsite(event.target.value)} tabIndex={-1} autoComplete="off" />
        </div>
        <label>
          Имя или псевдоним
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={60} required readOnly={nameLocked} />
        </label>
        <label>
          Email <span>(необязательно, не публикуется)</span>
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} />
        </label>
        <label>
          Сообщение
          <textarea value={body} onChange={(event) => setBody(event.target.value)} maxLength={MAX_LENGTH} rows={5} required />
        </label>
        {useTurnstile ? <div className="comments__turnstile" ref={turnstileContainer} /> : null}
        {useAltcha && !altchaReady ? <p className="comments__hint">Загрузка проверки…</p> : null}
        {useAltcha && altchaReady ? (
          <div className="comments__altcha">
            {React.createElement('altcha-widget', {
              ref: altchaWidget,
              challenge: '/api/public-comments/altcha-challenge',
              language: 'ru',
              type: 'checkbox',
              auto: 'onload',
              name: 'altcha',
            })}
          </div>
        ) : null}
        {captchaMode === 'invalid' || turnstileMisconfigured ? (
          <p className="comments__error" role="alert">Проверка защиты комментариев не настроена.</p>
        ) : null}
        <div className="comments__form-footer">
          <button type="submit" disabled={sending || !identityCheckComplete || (useTurnstile && !turnstileToken) || (useAltcha && !altchaReady) || captchaMode === 'invalid' || turnstileMisconfigured}>{sending ? 'Отправка…' : 'Отправить'}</button>
          <span>{body.length} / {MAX_LENGTH}</span>
        </div>
        {error ? <p className="comments__error" role="alert">{error}</p> : null}
        {notice ? <p className="comments__notice" role="status">{notice}</p> : null}
        {identityCheckComplete && !identityCookieReady ? (
          <p className="comments__hint">
            Браузер не подтвердил сохранение технических cookies. Комментарии можно отправлять, но имя не будет закреплено за браузером и не сохранится между посещениями.
          </p>
        ) : null}
        <p className="comments__hint">Не добавляйте ссылки и личные данные. Комментарии могут проверяться модератором.</p>
        {identityConfirmationOpen ? (
          <div className="comments__modal-backdrop">
            <section
              className="comments__identity-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="comments-identity-title"
              aria-describedby="comments-identity-description"
            >
              <h3 id="comments-identity-title">Подтверждение имени</h3>
              <p id="comments-identity-description">
                Данное имя и комментарии будут закреплены за этим браузером после отправки первого комментария. В другом браузере данное имя использовать не получится. Будьте внимательны в выборе имени.
              </p>
              <div className="comments__identity-actions">
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => void confirmIdentityAndSend()}
                >
                  Отправить
                </button>
                <button
                  type="button"
                  className="comments__identity-cancel"
                  disabled={sending}
                  onClick={() => {
                    pendingAltchaToken.current = null
                    setIdentityConfirmationOpen(false)
                  }}
                >
                  Отмена
                </button>
              </div>
            </section>
          </div>
        ) : null}
      </form>
    </div>
  )
}
