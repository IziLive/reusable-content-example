import { describe, expect, it } from 'vitest'
import { enforceCommentRateLimit } from '@/utilities/enforceCommentRateLimit'

const createPayload = () => {
  const records = new Map<string, Date>()
  const database = {
    collection: () => ({
      createIndex: async () => 'index',
      updateOne: async (
        filter: { key: string; expiresAt: { $lte: Date } },
        update: { $set: { expiresAt: Date } },
      ) => {
        const current = records.get(filter.key)
        if (current && current.getTime() <= filter.expiresAt.$lte.getTime()) {
          records.set(filter.key, update.$set.expiresAt)
          return { matchedCount: 1 }
        }
        return { matchedCount: 0 }
      },
      insertOne: async ({ key, expiresAt }: { key: string; expiresAt: Date }) => {
        if (records.has(key)) {
          throw Object.assign(new Error('Duplicate key'), { code: 11000 })
        }
        records.set(key, expiresAt)
      },
    }),
  }
  return {
    payload: { db: { connection: { db: database } } } as never,
    records,
  }
}

const headers = (ip = '203.0.113.8') => new Headers({ 'x-forwarded-for': ip })

describe('Comment rate limiting', () => {
  it('allows ten comments per IP in a fifteen-minute window', async () => {
    const { payload } = createPayload()
    for (let i = 0; i < 10; i += 1) {
      await expect(enforceCommentRateLimit(payload, headers())).resolves.toBe('allowed')
    }
    await expect(enforceCommentRateLimit(payload, headers())).resolves.toBe('limited')
  })

  it('keeps separate quotas for different IP addresses', async () => {
    const { payload } = createPayload()
    for (let i = 0; i < 10; i += 1) {
      await enforceCommentRateLimit(payload, headers('203.0.113.8'))
    }
    await expect(enforceCommentRateLimit(payload, headers('203.0.113.9'))).resolves.toBe('allowed')
  })

  it('fails closed when the client IP is missing or invalid', async () => {
    const { payload } = createPayload()
    await expect(enforceCommentRateLimit(payload, new Headers())).resolves.toBe('unavailable')
    await expect(enforceCommentRateLimit(payload, headers('not-an-ip'))).resolves.toBe('unavailable')
  })

  it('does not exceed the limit under concurrent requests', async () => {
    const { payload } = createPayload()
    const results = await Promise.all(
      Array.from({ length: 25 }, () => enforceCommentRateLimit(payload, headers())),
    )
    expect(results.filter((result) => result === 'allowed')).toHaveLength(10)
    expect(results.filter((result) => result === 'limited')).toHaveLength(15)
  })
})
