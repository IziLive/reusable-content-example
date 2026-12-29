import { NextRequest, NextResponse } from 'next/server'
import configPromise from '@payload-config'
import { getPayload } from 'payload'

const PAGE_SIZE = 30
const INSTALLATION_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

// Additional exact origins are intended for local/preview testing only.
// Production remains restricted to PUBLIC_SITE_ORIGIN unless explicitly configured.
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
  const installationId =
    request.cookies.get('izilive_comment_browser_id')?.value ||
    request.nextUrl.searchParams.get('installationId') ||
    ''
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
    isOwn: Boolean(
      installationId &&
      INSTALLATION_ID_PATTERN.test(installationId) &&
      doc.installationId === installationId
    ),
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

import { handlePublicCommentPost } from '@/utilities/handlePublicCommentPost'

export async function POST(request: NextRequest) {
  return handlePublicCommentPost(request, 'website')
}