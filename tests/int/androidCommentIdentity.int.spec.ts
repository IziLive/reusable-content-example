import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Payload } from 'payload'
import { getPayload } from 'payload'
import { GET } from '@/app/api/public-comments/android/identity/route'
import {
  activateAndroidCommentIdentity,
  claimAndroidCommentIdentity,
  getAndroidCommentIdentity,
  releaseAndroidCommentIdentity,
  releaseActiveAndroidCommentIdentity,
  isValidAndroidInstallationId,
  normalizeAndroidAuthorName,
} from '@/utilities/androidCommentIdentity'

vi.mock('@payload-config', () => ({
  default: Promise.resolve({}),
}))

vi.mock('payload', () => ({
  getPayload: vi.fn(),
}))

const INSTALLATION_ID = '123e4567-e89b-42d3-a456-426614174000'
const OTHER_INSTALLATION_ID = '223e4567-e89b-42d3-a456-426614174000'

type IdentityDocument = {
  _id?: string,
  installationId: string
  displayName: string
  normalizedName: string
  state?: 'pending' | 'active'
  claimToken?: string
  expiresAt?: Date
}

function setupDatabase() {
  const records = new Map<string, IdentityDocument>()

  const collection = {
    createIndex: vi.fn(async () => 'index-created'),

    findOne: vi.fn(async (query: Record<string, unknown>) => {
      return [...records.values()].find((record) =>
        Object.entries(query).every(([key, value]) =>
          record[key as keyof IdentityDocument] === value,
        ),
      ) ?? null
    }),

    insertOne: vi.fn(async (document: IdentityDocument) => {
      const duplicate = [...records.values()].some(
        (record) =>
          record.installationId === document.installationId ||
          record.normalizedName === document.normalizedName,
      )

      if (duplicate) {
        throw Object.assign(new Error('Duplicate key'), { code: 11000 })
      }

      records.set(document.installationId, { ...document })
      return { acknowledged: true }
    }),

    deleteOne: vi.fn(async (query: Record<string, unknown>) => {
      const existing = records.get(String(query.installationId))

      if (
        existing &&
        Object.entries(query).every(([key, value]) => {
          if (key === '_id') {
            return existing._id === value
          }

          if (
            key === 'state' &&
            value !== null &&
            typeof value === 'object' &&
            '$ne' in value
          ) {
            return existing.state !== (value as { $ne: unknown }).$ne
          }

          return existing[key as keyof IdentityDocument] === value
        })
      ) {
        records.delete(existing.installationId)
        return { deletedCount: 1 }
      }

      return { deletedCount: 0 }
    }),

    updateOne: vi.fn(async (
      query: Record<string, unknown>,
      update: {
        $set?: Partial<IdentityDocument>
        $unset?: Record<string, unknown>
      },
    ) => {
      const existing = records.get(String(query.installationId))

      if (
        !existing ||
        !Object.entries(query).every(([key, value]) =>
          existing[key as keyof IdentityDocument] === value,
        )
      ) {
        return { matchedCount: 0, modifiedCount: 0 }
      }

      Object.assign(existing, update.$set ?? {})
      for (const key of Object.keys(update.$unset ?? {})) {
        delete existing[key as keyof IdentityDocument]
      }

      return { matchedCount: 1, modifiedCount: 1 }
    }),
  }

  const database = {
    collection: vi.fn(() => collection),
  }

  const payload = {
    db: {
      connection: {
        db: database,
      },
    },
  }

  return {
    payload: payload as unknown as Payload,
    records,
    collection,
  }
}

describe('Android comment identity', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('validates installation UUIDs', () => {
    expect(isValidAndroidInstallationId(INSTALLATION_ID)).toBe(true)
    expect(isValidAndroidInstallationId('not-a-uuid')).toBe(false)
    expect(isValidAndroidInstallationId('123e4567-e89b-12d3-a456-426614174000')).toBe(false)
  })

  it('normalizes Unicode, whitespace and surrounding spaces', () => {
    expect(normalizeAndroidAuthorName('  Ｔｅｓｔ　  Автор  '))
      .toBe('Test Автор')
  })

  it('creates a persistent identity for the first successful name claim', async () => {
    const { payload, records, collection } = setupDatabase()

    const result = await claimAndroidCommentIdentity(
      payload,
      INSTALLATION_ID,
      '  Первый   Автор  ',
    )

    expect(result).toMatchObject({
      status: 'ok',
      created: true,
      identity: {
        installationId: INSTALLATION_ID,
        displayName: 'Первый Автор',
        normalizedName: 'первый автор',
      },
    })

    expect(records.size).toBe(1)
    expect(collection.createIndex).toHaveBeenCalledTimes(3)
  })

  it('returns the existing identity instead of changing its name', async () => {
    const { payload, records } = setupDatabase()

    records.set(INSTALLATION_ID, {
      installationId: INSTALLATION_ID,
      displayName: 'Закреплённое имя',
      normalizedName: 'закреплённое имя',
    })

    const result = await claimAndroidCommentIdentity(
      payload,
      INSTALLATION_ID,
      'Другое имя',
    )

    expect(result).toMatchObject({
      status: 'ok',
      created: false,
      identity: {
        displayName: 'Закреплённое имя',
        normalizedName: 'закреплённое имя',
      },
    })

    expect(records.size).toBe(1)
  })

  it('rejects a name already reserved by another installation', async () => {
    const { payload, records } = setupDatabase()

    records.set(INSTALLATION_ID, {
      installationId: INSTALLATION_ID,
      displayName: 'Общий Автор',
      normalizedName: 'общий автор',
    })

    const result = await claimAndroidCommentIdentity(
      payload,
      OTHER_INSTALLATION_ID,
      '  ОБЩИЙ   АВТОР ',
    )

    expect(result).toEqual({ status: 'name-taken' })
    expect(records.size).toBe(1)
    expect(records.has(OTHER_INSTALLATION_ID)).toBe(false)
  })

  it('handles concurrent claims from the same installation without creating duplicates', async () => {
    const { payload, records } = setupDatabase()

    const results = await Promise.all([
      claimAndroidCommentIdentity(payload, INSTALLATION_ID, 'Автор А'),
      claimAndroidCommentIdentity(payload, INSTALLATION_ID, 'Автор Б'),
    ])

    expect(results.every((result) => result.status === 'ok')).toBe(true)
    expect(results.filter(
      (result) => result.status === 'ok' && result.created,
    )).toHaveLength(1)

    expect(records.size).toBe(1)

    const stored = records.get(INSTALLATION_ID)
    expect(stored).toBeDefined()

    for (const result of results) {
      expect(result).toMatchObject({
        status: 'ok',
        identity: {
          displayName: stored?.displayName,
        },
      })
    }
  })

  it('shares one pending claim token between concurrent requests from the same installation', async () => {
    const { payload, records } = setupDatabase()

    const results = await Promise.all([
      claimAndroidCommentIdentity(payload, INSTALLATION_ID, 'Автор А'),
      claimAndroidCommentIdentity(payload, INSTALLATION_ID, 'Автор Б'),
    ])

    expect(results.every((result) => result.status === 'ok')).toBe(true)

    const successful = results.filter(
      (result) => result.status === 'ok',
    )

    expect(successful).toHaveLength(2)
    if (successful.length === 2) {
      expect(successful[0].claimToken).toBeTruthy()
      expect(successful[0].claimToken).toBe(successful[1].claimToken)
    }

    expect(records.size).toBe(1)
    expect(records.get(INSTALLATION_ID)?.state).toBe('pending')
  })

  it('activates a pending identity and removes its temporary token and expiry', async () => {
    const { payload, records } = setupDatabase()

    const claim = await claimAndroidCommentIdentity(
      payload,
      INSTALLATION_ID,
      'Новый автор',
    )

    expect(claim.status).toBe('ok')
    if (claim.status !== 'ok' || !claim.claimToken) {
      throw new Error('Expected a pending identity claim')
    }

    const activation = await activateAndroidCommentIdentity(
      payload,
      INSTALLATION_ID,
      claim.claimToken,
    )

    expect(activation).toBe('ok')
    expect(records.get(INSTALLATION_ID)).toMatchObject({
      state: 'active',
      displayName: 'Новый автор',
    })
    expect(records.get(INSTALLATION_ID)?.claimToken).toBeUndefined()
    expect(records.get(INSTALLATION_ID)?.expiresAt).toBeUndefined()
  })

  it('retries activation after transient database errors', async () => {
    const { payload, records, collection } = setupDatabase()

    const claim = await claimAndroidCommentIdentity(
      payload,
      INSTALLATION_ID,
      'Автор после сбоя',
    )

    if (claim.status !== 'ok' || !claim.claimToken) {
      throw new Error('Identity claim was not created')
    }

    collection.updateOne
      .mockRejectedValueOnce(new Error('Temporary MongoDB error'))
      .mockRejectedValueOnce(new Error('Temporary MongoDB error'))

    const activation = await activateAndroidCommentIdentity(
      payload,
      INSTALLATION_ID,
      claim.claimToken,
    )

    expect(activation).toBe('ok')
    expect(collection.updateOne).toHaveBeenCalledTimes(3)
    expect(records.get(INSTALLATION_ID)).toMatchObject({
      state: 'active',
      displayName: 'Автор после сбоя',
    })
    expect(records.get(INSTALLATION_ID)?.claimToken).toBeUndefined()
    expect(records.get(INSTALLATION_ID)?.expiresAt).toBeUndefined()
  })

  it('does not release an identity after another request has activated it', async () => {
    const { payload, records } = setupDatabase()

    const claim = await claimAndroidCommentIdentity(
      payload,
      INSTALLATION_ID,
      'Закреплённый автор',
    )

    expect(claim.status).toBe('ok')
    if (claim.status !== 'ok' || !claim.claimToken) {
      throw new Error('Expected a pending identity claim')
    }

    await activateAndroidCommentIdentity(payload, INSTALLATION_ID, claim.claimToken)

    // Поздний rollback параллельного запроса не должен удалить active-запись.
    await releaseAndroidCommentIdentity(payload, INSTALLATION_ID, claim.claimToken)

    expect(records.get(INSTALLATION_ID)).toMatchObject({
      state: 'active',
      displayName: 'Закреплённый автор',
    })
  })

  it('loads the bound display name through the identity API', async () => {
    const { payload, records } = setupDatabase()

    records.set(INSTALLATION_ID, {
      installationId: INSTALLATION_ID,
      displayName: 'Имя установки',
      normalizedName: 'имя установки',
    })

    vi.mocked(getPayload).mockResolvedValue(payload)

    const response = await GET(new NextRequest(
      `https://payload.nonventra.space/api/public-comments/android/identity?installationId=${INSTALLATION_ID}`,
    ))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      authorName: 'Имя установки',
    })
    expect(response.headers.get('Cache-Control')).toBe('no-store, private')
  })

  it('returns null when the installation has no bound name', async () => {
    const { payload } = setupDatabase()
    vi.mocked(getPayload).mockResolvedValue(payload)

    const response = await GET(new NextRequest(
      `https://payload.nonventra.space/api/public-comments/android/identity?installationId=${INSTALLATION_ID}`,
    ))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      authorName: null,
    })
  })

  it('rejects an invalid installation ID without accessing Payload', async () => {
    const response = await GET(new NextRequest(
      'https://payload.nonventra.space/api/public-comments/android/identity?installationId=invalid',
    ))

    expect(response.status).toBe(400)
    expect(getPayload).not.toHaveBeenCalled()
  })

  it('returns unavailable when the database connection is missing', async () => {
    const payload = {
      db: {
        connection: {
          db: null,
        },
      },
    } as unknown as Payload

    const result = await getAndroidCommentIdentity(payload, INSTALLATION_ID)

    expect(result).toEqual({ status: 'unavailable' })
  })
  it('releases an active Android identity', async () => {
    const { payload, records, collection } = setupDatabase()

    records.set(INSTALLATION_ID, {
      _id: 'identity-1',
      installationId: INSTALLATION_ID,
      displayName: 'Имя для освобождения',
      normalizedName: 'имя для освобождения',
      state: 'active',
    })

    const result = await releaseActiveAndroidCommentIdentity(
      payload,
      INSTALLATION_ID,
    )

    expect(result).toEqual({
      status: 'released',
      displayName: 'Имя для освобождения',
    })
    expect(records.has(INSTALLATION_ID)).toBe(false)
    expect(collection.deleteOne).toHaveBeenCalledWith({
      _id: 'identity-1',
      installationId: INSTALLATION_ID,
      state: { $ne: 'pending' },
    })
  })

  it('makes the released name available to another installation', async () => {
    const { payload, records } = setupDatabase()

    records.set(INSTALLATION_ID, {
      _id: 'identity-2',
      installationId: INSTALLATION_ID,
      displayName: 'Свободное имя',
      normalizedName: 'свободное имя',
      state: 'active',
    })

    const released = await releaseActiveAndroidCommentIdentity(
      payload,
      INSTALLATION_ID,
    )

    expect(released.status).toBe('released')

    const claim = await claimAndroidCommentIdentity(
      payload,
      OTHER_INSTALLATION_ID,
      'Свободное имя',
    )

    expect(claim).toMatchObject({
      status: 'ok',
      identity: {
        installationId: OTHER_INSTALLATION_ID,
        displayName: 'Свободное имя',
      },
    })
  })

  it('releases legacy identities without an explicit state', async () => {
    const { payload, records } = setupDatabase()

    records.set(INSTALLATION_ID, {
      _id: 'identity-3',
      installationId: INSTALLATION_ID,
      displayName: 'Старое имя',
      normalizedName: 'старое имя',
    })

    const result = await releaseActiveAndroidCommentIdentity(
      payload,
      INSTALLATION_ID,
    )

    expect(result).toEqual({
      status: 'released',
      displayName: 'Старое имя',
    })
    expect(records.has(INSTALLATION_ID)).toBe(false)
  })

  it('does not release a pending identity reservation', async () => {
    const { payload, records, collection } = setupDatabase()

    records.set(INSTALLATION_ID, {
      _id: 'identity-4',
      installationId: INSTALLATION_ID,
      displayName: 'Временное имя',
      normalizedName: 'временное имя',
      state: 'pending',
      claimToken: 'pending-token',
      expiresAt: new Date(Date.now() + 60_000),
    })

    const result = await releaseActiveAndroidCommentIdentity(
      payload,
      INSTALLATION_ID,
    )

    expect(result).toEqual({ status: 'not-found' })
    expect(records.get(INSTALLATION_ID)).toMatchObject({
      state: 'pending',
      claimToken: 'pending-token',
    })
    expect(collection.deleteOne).not.toHaveBeenCalled()
  })

  it('returns not-found when the same identity is released twice', async () => {
    const { payload, records } = setupDatabase()

    records.set(INSTALLATION_ID, {
      _id: 'identity-5',
      installationId: INSTALLATION_ID,
      displayName: 'Однократное освобождение',
      normalizedName: 'однократное освобождение',
      state: 'active',
    })

    const first = await releaseActiveAndroidCommentIdentity(
      payload,
      INSTALLATION_ID,
    )
    const second = await releaseActiveAndroidCommentIdentity(
      payload,
      INSTALLATION_ID,
    )

    expect(first).toMatchObject({ status: 'released' })
    expect(second).toEqual({ status: 'not-found' })
    expect(records.has(INSTALLATION_ID)).toBe(false)
  })

  it('returns unavailable when the identity database is disconnected', async () => {
    const payload = {
      db: {
        connection: {
          db: null,
        },
      },
    } as unknown as Payload

    const result = await releaseActiveAndroidCommentIdentity(
      payload,
      INSTALLATION_ID,
    )

    expect(result).toEqual({ status: 'unavailable' })
  })
})