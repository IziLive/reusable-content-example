import { createHash } from 'node:crypto'
import configPromise from '@payload-config'
import { getPayload } from 'payload'

export const dynamic = 'force-dynamic'

export async function GET(): Promise<Response> {
  const payload = await getPayload({ config: configPromise })

  const result = await payload.find({
    collection: 'pages',
    depth: 0,
    draft: false,
    limit: 1,
    pagination: false,
    overrideAccess: true,
    where: {
      and: [
        { slug: { equals: 'privacy-policy' } },
        { _status: { equals: 'published' } },
      ],
    },
  })

  const page = result.docs[0]

  const normalizeForRevision = (value: unknown): unknown => {
    if (Array.isArray(value)) {
      return value.map(normalizeForRevision)
    }

    if (value !== null && typeof value === 'object') {
      const ignoredKeys = new Set([
        'id',
        '_id',
        'createdAt',
        'updatedAt',
        'publishedAt',
        '_createdAt',
        '_updatedAt',
        '_version',
        'version',
      ])

      return Object.fromEntries(
        Object.entries(value as Record<string, unknown>)
          .filter(([key]) => !ignoredKeys.has(key))
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([key, nestedValue]) => [
            key,
            normalizeForRevision(nestedValue),
          ]),
      )
    }

    return value
  }

  const revision = page
    ? createHash('sha256')
        .update(
          JSON.stringify(
            normalizeForRevision({
              title: page.title,
              hero: page.hero,
              topArea: page.topArea,
              layout: page.layout,
              sidebar: page.sidebar,
              bottomArea: page.bottomArea,
            }),
          ),
        )
        .digest('hex')
    : 'no-published-policy'

  return Response.json(
    { revision },
    {
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    },
  )
}