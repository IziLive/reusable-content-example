import { NextRequest, NextResponse } from 'next/server'
import configPromise from '@payload-config'
import { getPayload } from 'payload'

const PAGE_SIZE = 30
const MAX_BODY_LENGTH = 2000
const MAX_NAME_LENGTH = 60
const MAX_REQUEST_BYTES = 16 * 1024

const plainText = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  !/[<>]/.test(value) &&
  !/(https?:\/\/|www\.|\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/\S*)?)/i.test(value)

const getID = (value: unknown): string | null => {
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (value && typeof value === 'object' && 'id' in value) {
    const id = (value as { id?: unknown }).id
    if (typeof id === 'string' || typeof id === 'number') return String(id)
  }
  return null
}

const isSameOrigin = (request: NextRequest): boolean => {
  const origin = request.headers.get('origin')
  if (!origin) return true
  try {
    return new URL(origin).origin === request.nextUrl.origin
  } catch {
    return false
  }
}

const toPublicComment = (doc: {
  id: string | number
  authorName: string
  body: string
  createdAt: string
  parent?: unknown
}) => ({
  id: String(doc.id),
  authorName: doc.authorName,
  body: doc.body,
  createdAt: doc.createdAt,
  parent: getID(doc.parent),
})

export async function GET(request: NextRequest) {
  const pageID = request.nextUrl.searchParams.get('pageID')
  const requestedPage = Number(request.nextUrl.searchParams.get('page') || 1)
  const pageNumber = Number.isFinite(requestedPage)
    ? Math.min(10000, Math.max(1, Math.floor(requestedPage)))
    : 1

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
        { parent: { equals: null } },
      ],
    },
  })

  const rootIDs = result.docs.map((doc) => String(doc.id))
  const replies = rootIDs.length
    ? await payload.find({
        collection: 'comments',
        depth: 0,
        limit: 100,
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

  return NextResponse.json({
    docs: [...result.docs.map(toPublicComment), ...replies.docs.map(toPublicComment)],
    hasNextPage: result.hasNextPage,
    nextPage: result.nextPage,
  })
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: 'Недопустимый источник запроса.' }, { status: 403 })
  }

  const contentLength = Number(request.headers.get('content-length') || 0)
  if (contentLength > MAX_REQUEST_BYTES) {
    return NextResponse.json({ error: 'Слишком большой запрос.' }, { status: 413 })
  }

  let input: Record<string, unknown>
  try {
    input = await request.json()
  } catch {
    return NextResponse.json({ error: 'Некорректный запрос.' }, { status: 400 })
  }

  const pageID = getID(input.pageID)
  const parentID = input.parentID == null ? null : getID(input.parentID)
  const authorName = typeof input.authorName === 'string' ? input.authorName.trim() : ''
  const body = typeof input.body === 'string' ? input.body.trim() : ''
  const email = typeof input.email === 'string' ? input.email.trim() : ''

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

  const created = await payload.create({
    collection: 'comments',
    overrideAccess: true,
    data: {
      page: pageID,
      parent: parentID,
      authorName,
      ...(email ? { email } : {}),
      body,
      status: 'published',
    },
  })

  return NextResponse.json({
    id: String(created.id),
    message: 'Комментарий опубликован.',
  }, { status: 201 })
}
