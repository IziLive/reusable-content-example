import { NextRequest, NextResponse } from 'next/server'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { enforceCommentRateLimit } from '@/utilities/enforceCommentRateLimit'
import { verifyCommentTurnstile } from '@/utilities/verifyCommentTurnstile'
import { verifyCommentAltcha } from '@/utilities/verifyCommentAltcha'
import { getCommentsCaptchaMode } from '@/utilities/getCommentsCaptchaMode'
import { assessCommentRisk } from '@/utilities/assessCommentRisk'

const PAGE_SIZE = 30
const MAX_BODY_LENGTH = 2000
const MAX_NAME_LENGTH = 60
const MAX_REQUEST_BYTES = 16 * 1024
const PUBLIC_SITE_ORIGIN = 'https://payload.nonventra.space'

// Additional exact origins are intended for local/preview testing only.
// Production remains restricted to PUBLIC_SITE_ORIGIN unless explicitly configured.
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

export async function GET(request: NextRequest) {
  const pageID = request.nextUrl.searchParams.get('pageID')
  const pageNumber = Math.max(1, Number(request.nextUrl.searchParams.get('page') || 1))
  if (!pageID) return NextResponse.json({ error: 'Не указана страница.' }, { status: 400 })

  const payload = await getPayload({ config: configPromise })
  const page = await payload.findByID({
    collection: 'pages',
    id: pageID,
    depth: 0,
    overrideAccess: true,
  }).catch(() => null)

  if (!page || page._status !== 'published' || page.commentsEnabled === false) {
    return NextResponse.json({ error: 'Комментарии недоступны.' }, { status: 404 })
  }

  // Paginate top-level comments, then fetch all replies for those comments.
  // This keeps a comment and its replies together even when the discussion spans pages.
  const result = await payload.find({
    collection: 'comments',
    depth: 0,
    limit: PAGE_SIZE,
    page: pageNumber,
    sort: '-createdAt',
    overrideAccess: true,
    where: {
      and: [
        { page: { equals: pageID } },
        { status: { equals: 'published' } },
        {
          or: [
            { parent: { exists: false } },
            { parent: { equals: null } },
          ],
        },
      ],
    },
  })

  const rootIDs = result.docs.map((doc) => String(doc.id))
  const replies = rootIDs.length
    ? await payload.find({
        collection: 'comments',
        depth: 0,
        pagination: false,
        sort: 'createdAt',
        overrideAccess: true,
        where: {
          and: [
            { page: { equals: pageID } },
            { status: { equals: 'published' } },
            { parent: { in: rootIDs } },
          ],
        },
      })
    : { docs: [] }

  const toPublicComment = (doc: (typeof result.docs)[number]) => ({
    id: String(doc.id),
    authorName: doc.authorName,
    body: doc.body,
    createdAt: doc.createdAt,
    parent: getID(doc.parent),
  })
  const docs = [
    ...result.docs.map(toPublicComment),
    ...replies.docs.map(toPublicComment),
  ]

  return NextResponse.json({
    docs,
    hasNextPage: result.hasNextPage,
    nextPage: result.nextPage,
  })
}

export async function POST(request: NextRequest) {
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

  const captchaMode = getCommentsCaptchaMode()
  if (!captchaMode) {
    return NextResponse.json({ error: 'Настройки проверки защиты некорректны.' }, { status: 503 })
  }
  const expectedHostname = new URL(PUBLIC_SITE_ORIGIN).hostname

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
  }

  const rateLimit = await enforceCommentRateLimit(payload, request.headers)
  if (rateLimit === 'limited') {
    return NextResponse.json({ error: 'Слишком много комментариев. Попробуйте позже.' }, { status: 429 })
  }
  if (rateLimit === 'unavailable') {
    return NextResponse.json({ error: 'Не удалось проверить ограничение отправки. Попробуйте позже.' }, { status: 503 })
  }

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

  const moderation = assessCommentRisk(authorName, body, recentDuplicate.docs.length > 0)
  const created = await payload.create({
    collection: 'comments',
    overrideAccess: true,
    data: {
      page: pageID,
      parent: parentID,
      authorName,
      ...(email ? { email } : {}),
      body,
      status: moderation.status,
      moderationReason: moderation.reason,
    },
  })

  const message = moderation.status === 'published'
    ? 'Комментарий опубликован.'
    : moderation.status === 'pending'
      ? 'Комментарий отправлен на проверку.'
      : 'Комментарий не прошёл автоматическую проверку.'

  return NextResponse.json({
    id: String(created.id),
    status: moderation.status,
    message,
  }, { status: 201 })
}
