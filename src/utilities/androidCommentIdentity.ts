import { randomUUID } from 'node:crypto'
import type { Payload } from 'payload'

const COLLECTION = 'comment_android_identities'
const PENDING_TTL_MS = 15 * 60 * 1000
const INSTALLATION_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export type AndroidCommentIdentity = {
  installationId: string
  displayName: string
  normalizedName: string
  state?: 'pending' | 'active'
  claimToken?: string
  expiresAt?: Date
}

type IdentityResult =
  | {
      status: 'ok'
      identity: AndroidCommentIdentity
      created: boolean
      claimToken: string | null
    }
  | { status: 'name-taken' }
  | { status: 'unavailable' }

const indexes = new WeakMap<object, Promise<void>>()

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  (error as { code?: unknown }).code === 11000

const isPendingExpired = (identity: AndroidCommentIdentity): boolean =>
  identity.state === 'pending' &&
  (!identity.expiresAt || identity.expiresAt.getTime() <= Date.now())

const isActive = (identity: AndroidCommentIdentity): boolean =>
  identity.state !== 'pending'

export const isValidAndroidInstallationId = (value: string): boolean =>
  INSTALLATION_ID_PATTERN.test(value)

export const normalizeAndroidAuthorName = (value: string): string =>
  value.normalize('NFKC').trim().replace(/\s+/gu, ' ')

const getCollection = async (payload: Payload) => {
  const database = payload.db.connection.db
  if (!database) throw new Error('MongoDB connection is unavailable')

  const collection = database.collection<AndroidCommentIdentity>(COLLECTION)

  let indexPromise = indexes.get(database)
  if (!indexPromise) {
    indexPromise = Promise.all([
      collection.createIndex({ installationId: 1 }, { unique: true }),
      collection.createIndex({ normalizedName: 1 }, { unique: true }),
      collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    ])
      .then(() => undefined)
      .catch((error: unknown) => {
        indexes.delete(database)
        throw error
      })

    indexes.set(database, indexPromise)
  }

  await indexPromise
  return collection
}

export const getAndroidCommentIdentity = async (
  payload: Payload,
  installationId: string,
): Promise<
  | { status: 'ok'; identity: AndroidCommentIdentity | null }
  | { status: 'unavailable' }
> => {
  try {
    const collection = await getCollection(payload)
    const identity = await collection.findOne({ installationId })

    if (identity && isPendingExpired(identity)) {
      await collection.deleteOne({
        installationId,
        state: 'pending',
        claimToken: identity.claimToken,
      })
      return { status: 'ok', identity: null }
    }

    return { status: 'ok', identity }
  } catch {
    return { status: 'unavailable' }
  }
}

export const claimAndroidCommentIdentity = async (
  payload: Payload,
  installationId: string,
  requestedName: string,
): Promise<IdentityResult> => {
  const displayName = normalizeAndroidAuthorName(requestedName)
  const normalizedName = displayName.toLowerCase()

  if (!displayName || !normalizedName) return { status: 'unavailable' }

  try {
    const collection = await getCollection(payload)

    const existing = await collection.findOne({ installationId })
    if (existing) {
      if (isActive(existing)) {
        return {
          status: 'ok',
          identity: existing,
          created: false,
          claimToken: null,
        }
      }

      if (!isPendingExpired(existing) && existing.claimToken) {
        return {
          status: 'ok',
          identity: existing,
          created: false,
          claimToken: existing.claimToken,
        }
      }

      await collection.deleteOne({
        installationId,
        state: 'pending',
        claimToken: existing.claimToken,
      })
    }

    // Две попытки позволяют очистить просроченную резервацию,
    // если TTL-индекс MongoDB ещё не успел её удалить.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const identity: AndroidCommentIdentity = {
        installationId,
        displayName,
        normalizedName,
        state: 'pending',
        claimToken: randomUUID(),
        expiresAt: new Date(Date.now() + PENDING_TTL_MS),
      }

      try {
        await collection.insertOne(identity)

        return {
          status: 'ok',
          identity,
          created: true,
          claimToken: identity.claimToken!,
        }
      } catch (error) {
        if (!isDuplicateKeyError(error)) throw error

        const sameInstallation = await collection.findOne({ installationId })
        if (sameInstallation) {
          if (isActive(sameInstallation)) {
            return {
              status: 'ok',
              identity: sameInstallation,
              created: false,
              claimToken: null,
            }
          }

          if (!isPendingExpired(sameInstallation) && sameInstallation.claimToken) {
            return {
              status: 'ok',
              identity: sameInstallation,
              created: false,
              claimToken: sameInstallation.claimToken,
            }
          }

          await collection.deleteOne({
            installationId,
            state: 'pending',
            claimToken: sameInstallation.claimToken,
          })
          continue
        }

        const sameName = await collection.findOne({ normalizedName })
        if (sameName && isPendingExpired(sameName)) {
          await collection.deleteOne({
            installationId: sameName.installationId,
            state: 'pending',
            claimToken: sameName.claimToken,
          })
          continue
        }

        return { status: 'name-taken' }
      }
    }

    return { status: 'unavailable' }
  } catch {
    return { status: 'unavailable' }
  }
}

export const activateAndroidCommentIdentity = async (
  payload: Payload,
  installationId: string,
  claimToken: string,
): Promise<'ok' | 'unavailable'> => {
  const retryDelays = [0, 50, 150]

  for (let attempt = 0; attempt < retryDelays.length; attempt += 1) {
    if (retryDelays[attempt] > 0) {
      await new Promise((resolve) => setTimeout(resolve, retryDelays[attempt]))
    }

    try {
      const collection = await getCollection(payload)

      const result = await collection.updateOne(
        { installationId, state: 'pending', claimToken },
        {
          $set: { state: 'active' },
          $unset: { claimToken: '', expiresAt: '' },
        },
      )

      if (result.matchedCount > 0) return 'ok'

      // Другой параллельный запрос мог уже активировать ту же привязку.
      const current = await collection.findOne({ installationId })
      if (current && isActive(current)) return 'ok'

      return 'unavailable'
    } catch {
      if (attempt === retryDelays.length - 1) {
        return 'unavailable'
      }
    }
  }

  return 'unavailable'
}

export const releaseAndroidCommentIdentity = async (
  payload: Payload,
  installationId: string,
  claimToken: string,
): Promise<void> => {
  try {
    const collection = await getCollection(payload)
    await collection.deleteOne({
      installationId,
      state: 'pending',
      claimToken,
    })
  } catch {
    // Ошибка очистки не должна подменять исходную ошибку создания комментария.
  }
}
export const releaseActiveAndroidCommentIdentity = async (
  payload: Payload,
  installationId: string,
): Promise<
  | { status: 'released'; displayName: string }
  | { status: 'not-found' }
  | { status: 'unavailable' }
> => {
  try {
    const collection = await getCollection(payload)
    const identity = await collection.findOne({ installationId })

    if (!identity || !isActive(identity)) {
      return { status: 'not-found' }
    }

    // Удаляем именно найденную запись. Временные pending-резервации
    // не затрагиваются; старые записи без state считаются активными.
    const result = await collection.deleteOne({
      _id: identity._id,
      installationId,
      state: { $ne: 'pending' },
    })

    if (result.deletedCount !== 1) {
      return { status: 'not-found' }
    }

    return {
      status: 'released',
      displayName: identity.displayName,
    }
  } catch {
    return { status: 'unavailable' }
  }
}