import { NextRequest, NextResponse } from 'next/server'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { enforceCommentRateLimit } from '@/utilities/enforceCommentRateLimit'
import { verifyCommentTurnstile } from '@/utilities/verifyCommentTurnstile'
import { verifyCommentAltcha } from '@/utilities/verifyCommentAltcha'
import { getCommentsCaptchaMode } from '@/utilities/getCommentsCaptchaMode'
import { assessCommentRisk } from '@/utilities/assessCommentRisk'
import { getAndroidCommentsCaptchaSettings } from '@/utilities/getAndroidCommentsCaptchaSettings'
import { verifyAndroidCommentAltcha } from '@/utilities/verifyAndroidCommentAltcha'
import { activateAndroidCommentIdentity, getAndroidCommentIdentity, claimAndroidCommentIdentity, releaseAndroidCommentIdentity, type AndroidCommentIdentity } from '@/utilities/androidCommentIdentity'

const MAX_BODY_LENGTH = 2000
const MAX_NAME_LENGTH = 60
const MAX_REQUEST_BYTES = 16 * 1024
const PUBLIC_SITE_ORIGIN = 'https://payload.nonventra.space'
const INSTALLATION_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const getAllowedCommentOrigins = (): Set<string> => {
  const configuredOrigins = (process.env.COMMENTS_ALLOWED_ORIGINS || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
    .flatMap((value) => {
      try {
        return [new URL(value).origin]
      } catch {
        return []
      }
    })

  return new Set([PUBLIC_SITE_ORIGIN, ...configuredOrigins])
}

const plainText = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  !/[<>]/.test(value) &&
  !/(https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|net|org|ru|io|info|xyz)\b)/i.test(value)

const getID = (value: unknown): string | null => {
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (value && typeof value === 'object' && 'id' in value) {
    const id = (value as { id?: unknown }).id
    if (typeof id === 'string' || typeof id === 'number') return String(id)
  }
  return null
}
export async function handlePublicCommentPost(request: NextRequest, client: 'website' | 'android' = 'website') {
  const origin = request.headers.get('origin')
  let originURL: URL

  try {
    if (!origin) throw new Error('Missing origin')
    originURL = new URL(origin)
  } catch {
    return NextResponse.json({ error: 'Недопустимый источник запроса.' }, { status: 403 })
  }

  if (!getAllowedCommentOrigins().has(originURL.origin)) {
    return NextResponse.json({ error: 'Недопустимый источник запроса.' }, { status: 403 })
  }

  const androidCaptchaSettings = client === 'android'
    ? getAndroidCommentsCaptchaSettings()
    : null

  const captchaMode = client === 'website'
    ? getCommentsCaptchaMode()
    : null

  if (client === 'website' && !captchaMode) {
    return NextResponse.json({ error: 'Настройки проверки защиты некорректны.' }, { status: 503 })
  }

  if (client === 'android' && !androidCaptchaSettings) {
    return NextResponse.json({ error: 'Настройки защиты Android некорректны.' }, { status: 503 })
  }

  const expectedHostname = process.env.NODE_ENV !== 'production' && ['localhost', '127.0.0.1'].includes(originURL.hostname) ? originURL.hostname : new URL(PUBLIC_SITE_ORIGIN).hostname

  const contentLength = Number(request.headers.get('content-length') || 0)
  if (contentLength > MAX_REQUEST_BYTES) {
    return NextResponse.json({ error: 'Слишком большой запрос.' }, { status: 413 })
  }

  let input: Record<string, unknown>
  try {
    const rawBody = await request.text()
    if (new TextEncoder().encode(rawBody).byteLength > MAX_REQUEST_BYTES) {
      return NextResponse.json({ error: 'Слишком большой запрос.' }, { status: 413 })
    }

    const parsed: unknown = JSON.parse(rawBody)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return NextResponse.json({ error: 'Некорректный запрос.' }, { status: 400 })
    }
    input = parsed as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: 'Некорректный запрос.' }, { status: 400 })
  }

  const pageID = getID(input.pageID)
  const parentID = input.parentID == null ? null : getID(input.parentID)
  const authorName = typeof input.authorName === 'string' ? input.authorName.trim() : ''
  const body = typeof input.body === 'string' ? input.body.trim() : ''
  const email = typeof input.email === 'string' ? input.email.trim() : ''
  const captchaToken = typeof input.captchaToken === 'string' ? input.captchaToken : ''
  const honeypot = typeof input.website === 'string' ? input.website : ''
  const formElapsedMs = typeof input.formElapsedMs === 'number' ? input.formElapsedMs : 0
  const identityConsent = input.identityConsent === true
  const installationId = typeof input.installationId === 'string'
    ? input.installationId.trim()
    : ''

  if (installationId && !INSTALLATION_ID_PATTERN.test(installationId)) {
    return NextResponse.json({ error: 'Некорректный идентификатор установки.' }, { status: 400 })
  }

  // Для сайта используем только уже сохранённую техническую cookie.
  // Если браузер её не принимает, комментарий всё равно можно отправить,
  // но постоянная привязка имени для этого запроса не создаётся.
  const browserCookie = request.cookies.get('izilive_comment_browser_id')?.value || ''
  const identityId = client === 'android'
    ? installationId
    : (INSTALLATION_ID_PATTERN.test(browserCookie) ? browserCookie : '')
  if (honeypot) {
    return NextResponse.json({ error: 'Не удалось отправить комментарий.' }, { status: 400 })
  }
  if (!Number.isFinite(formElapsedMs) || formElapsedMs < 3000 || formElapsedMs > 2 * 60 * 60 * 1000) {
    return NextResponse.json({ error: 'Форма заполнена слишком быстро. Обновите страницу и попробуйте ещё раз.' }, { status: 400 })
  }

  if (!pageID || !plainText(authorName) || authorName.length > MAX_NAME_LENGTH) {
    return NextResponse.json({ error: 'Проверьте имя или псевдоним.' }, { status: 400 })
  }
  if (!plainText(body) || body.length > MAX_BODY_LENGTH) {
    return NextResponse.json({ error: 'Текст должен содержать до 2000 символов и не содержать ссылок или HTML.' }, { status: 400 })
  }
  if (email && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)) {
    return NextResponse.json({ error: 'Проверьте адрес электронной почты.' }, { status: 400 })
  }

  const payload = await getPayload({ config: configPromise })
  const page = await payload.findByID({
    collection: 'pages',
    id: pageID,
    depth: 0,
    overrideAccess: true,
  }).catch(() => null)

  if (!page || page._status !== 'published' || page.commentsEnabled === false) {
    return NextResponse.json({ error: 'Комментарии на этой странице отключены.' }, { status: 404 })
  }

  if (parentID) {
    const parent = await payload.findByID({
      collection: 'comments',
      id: parentID,
      depth: 0,
      overrideAccess: true,
    }).catch(() => null)
    if (!parent || parent.status !== 'published' || getID(parent.page) !== pageID || parent.parent) {
      return NextResponse.json({ error: 'Нельзя ответить на этот комментарий.' }, { status: 400 })
    }

    if (identityId && parent.installationId === identityId) {
      return NextResponse.json({
        error: 'Нельзя отвечать на собственный комментарий с этой установки.',
      }, { status: 400 })
    }
  }

  const rateLimit = await enforceCommentRateLimit(payload, request.headers)
  if (rateLimit === 'limited') {
    return NextResponse.json({ error: 'Слишком много комментариев. Попробуйте позже.' }, { status: 429 })
  }
  if (rateLimit === 'unavailable') {
    return NextResponse.json({ error: 'Не удалось проверить ограничение отправки. Попробуйте позже.' }, { status: 503 })
  }

  if (client === 'website') {
    if (captchaMode === 'turnstile') {
      const turnstile = await verifyCommentTurnstile(captchaToken, expectedHostname)
      if (turnstile === 'invalid') {
        return NextResponse.json({ error: 'Проверка защиты не пройдена. Повторите её и отправьте комментарий снова.' }, { status: 403 })
      }
      if (turnstile === 'unavailable') {
        return NextResponse.json({ error: 'Проверка защиты временно недоступна. Попробуйте позже.' }, { status: 503 })
      }
    } else if (captchaMode === 'altcha') {
      const altcha = await verifyCommentAltcha(captchaToken, payload)
      if (altcha === 'invalid') {
        return NextResponse.json({ error: 'Проверка защиты не пройдена. Повторите её и отправьте комментарий снова.' }, { status: 403 })
      }
      if (altcha === 'unavailable') {
        return NextResponse.json({ error: 'Проверка защиты временно недоступна. Попробуйте позже.' }, { status: 503 })
      }
    }
  }

  let effectiveAuthorName = authorName
  let existingAndroidIdentity: AndroidCommentIdentity | null = null

  if (identityId) {
    const identityResult = await getAndroidCommentIdentity(payload, identityId)

    if (identityResult.status === 'unavailable') {
      return NextResponse.json(
        { error: 'Не удалось проверить закреплённое имя. Попробуйте позже.' },
        { status: 503 },
      )
    }

    existingAndroidIdentity = identityResult.identity
    if (existingAndroidIdentity) {
      effectiveAuthorName = existingAndroidIdentity.displayName
    }
  }

  // Новая привязка имени на сайте допускается только после явного подтверждения.
  // Android использует собственный интерфейс подтверждения и этим условием не затрагивается.
  if (
    client === 'website' &&
    identityId &&
    !existingAndroidIdentity &&
    !identityConsent
  ) {
    return NextResponse.json(
      {
        code: 'IDENTITY_CONSENT_REQUIRED',
        error: 'Подтвердите привязку имени к этому браузеру.',
      },
      { status: 428, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  const recentDuplicate = await payload.find({
    collection: 'comments',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    where: {
      and: [
        { page: { equals: pageID } },
        { body: { equals: body } },
        { createdAt: { greater_than: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString() } },
      ],
    },
  })

  let moderation = assessCommentRisk(effectiveAuthorName, body, recentDuplicate.docs.length > 0)

  if (client === 'android' && androidCaptchaSettings && androidCaptchaSettings.mode !== 'off') {
    const captchaRequired =
      androidCaptchaSettings.mode === 'required' ||
      (androidCaptchaSettings.mode === 'adaptive' && moderation.score >= 2)

    if (captchaRequired && !captchaToken) {
      return NextResponse.json({
        code: 'CAPTCHA_REQUIRED',
        error: 'Для отправки комментария необходимо пройти проверку защиты.',
      }, { status: 428, headers: { 'Cache-Control': 'no-store' } })
    }

    if (captchaRequired || captchaToken) {
      const verification = await verifyAndroidCommentAltcha(captchaToken, payload)

      if (verification === 'invalid') {
        return NextResponse.json({
          error: 'Проверка защиты не пройдена. Повторите её и отправьте комментарий снова.',
        }, { status: 403 })
      }

      if (verification === 'unavailable') {
        return NextResponse.json({
          error: 'Проверка защиты Android временно недоступна. Попробуйте позже.',
        }, { status: 503 })
      }
    }
  }

  let identityClaimToken: string | null = null

  if (
    identityId &&
    (!existingAndroidIdentity || existingAndroidIdentity.state === 'pending')
  ) {
    const claimResult = await claimAndroidCommentIdentity(
      payload,
      identityId,
      effectiveAuthorName,
    )

    if (claimResult.status === 'name-taken') {
      return NextResponse.json(
        {
          code: 'AUTHOR_NAME_TAKEN',
          error: 'Это имя уже занято. Выберите другое имя.',
        },
        { status: 409 },
      )
    }

    if (claimResult.status === 'unavailable') {
      return NextResponse.json(
        { error: 'Не удалось закрепить имя. Попробуйте позже.' },
        { status: 503 },
      )
    }

    effectiveAuthorName = claimResult.identity.displayName
    identityClaimToken = claimResult.claimToken

    if (effectiveAuthorName !== authorName) {
      moderation = assessCommentRisk(
        effectiveAuthorName,
        body,
        recentDuplicate.docs.length > 0,
      )
    }
  }
  let created
  try {
    created = await payload.create({
    collection: 'comments',
    overrideAccess: true,
    data: {
      page: pageID,
      parent: parentID,
      ...(identityId ? { installationId: identityId } : {}),
      authorName: effectiveAuthorName,
      ...(email ? { email } : {}),
      body,
      status: moderation.status,
      moderationReason: moderation.reason,
    },
    })
  } catch (error) {
    if (identityClaimToken && identityId) {
      await releaseAndroidCommentIdentity(
        payload,
        identityId,
        identityClaimToken,
      )
    }
    throw error
  }

  if (identityClaimToken && identityId) {
    // Комментарий уже сохранён. Подтверждаем привязку только своим токеном.
    await activateAndroidCommentIdentity(
      payload,
      identityId,
      identityClaimToken,
    )
  }

  const message = moderation.status === 'published'
    ? 'Комментарий опубликован.'
    : moderation.status === 'pending'
      ? 'Комментарий отправлен на проверку.'
      : 'Комментарий не прошёл автоматическую проверку.'

  const response = NextResponse.json({
    id: String(created.id),
    status: moderation.status,
    message,
    ...(identityId ? { authorName: effectiveAuthorName } : {}),
  }, { status: 201 })

  return response
}
