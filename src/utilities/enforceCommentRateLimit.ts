import { createHash } from 'node:crypto'
import { isIP } from 'node:net'
import type { Payload } from 'payload'

const MAX_COMMENTS_PER_IP = 10
const WINDOW_MS = 15 * 60 * 1000
const COLLECTION = 'comment_rate_limits'
const ttlIndexes = new WeakMap<object, Promise<void>>()

const getClientIP = (headers: Headers): string | undefined => {
  const forwardedFor = headers.get('x-forwarded-for')
  const address = forwardedFor
    ?.split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .at(-1)

  return address && isIP(address) ? address : undefined
}

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  (error as { code?: unknown }).code === 11000

export const enforceCommentRateLimit = async (
  payload: Payload,
  headers: Headers,
): Promise<'allowed' | 'limited' | 'unavailable'> => {
  const ip = getClientIP(headers)
  if (!ip) return 'unavailable'

  const database = payload.db.connection.db
  if (!database) return 'unavailable'

  const collection = database.collection(COLLECTION)
  let indexPromise = ttlIndexes.get(database)
  if (!indexPromise) {
    indexPromise = Promise.all([
      collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      collection.createIndex({ key: 1 }, { unique: true }),
    ])
      .then(() => undefined)
      .catch((error: unknown) => {
        ttlIndexes.delete(database)
        throw error
      })
    ttlIndexes.set(database, indexPromise)
  }

  try {
    await indexPromise
    const now = Date.now()
    const expiresAt = new Date(now + WINDOW_MS)
    const identity = createHash('sha256').update(ip).digest('hex')

    for (let slot = 0; slot < MAX_COMMENTS_PER_IP; slot += 1) {
      const key = `ip:${identity}:${slot}`
      const result = await collection.updateOne(
        { key, expiresAt: { $lte: new Date(now) } },
        { $set: { expiresAt } },
      )
      if (result.matchedCount === 1) return 'allowed'

      try {
        await collection.insertOne({ key, expiresAt })
        return 'allowed'
      } catch (error) {
        if (!isDuplicateKeyError(error)) throw error
      }
    }

    return 'limited'
  } catch {
    return 'unavailable'
  }
}
