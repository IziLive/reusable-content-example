import { beforeEach, describe, expect, it, vi } from 'vitest'
import { solveChallenge } from 'altcha-lib'
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2'
import type { Payload } from 'payload'
import {
  createAndroidCommentAltchaChallenge,
  verifyAndroidCommentAltcha,
} from '../../src/utilities/verifyAndroidCommentAltcha'

const TEST_SECRET = 'android-altcha-test-secret-0123456789abcdef'

function createPayloadStub() {
  const usedNonces = new Set<string>()

  const collection = {
    createIndex: vi.fn(async () => 'index-created'),
    insertOne: vi.fn(async (document: { nonce: string }) => {
      if (usedNonces.has(document.nonce)) {
        throw Object.assign(new Error('Duplicate nonce'), { code: 11000 })
      }

      usedNonces.add(document.nonce)
      return { acknowledged: true }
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
  } as unknown as Payload

  return { payload, collection }
}

async function createSolvedToken() {
  const challenge = await createAndroidCommentAltchaChallenge()

  const solution = await solveChallenge({
    challenge,
    deriveKey,
    timeout: 30_000,
  })

  if (!solution) {
    throw new Error('ALTCHA solver did not find a solution within 30 seconds.')
  }

  const token = Buffer.from(
    JSON.stringify({ challenge, solution }),
    'utf8',
  ).toString('base64')

  return { challenge, solution, token }
}

describe('verifyAndroidCommentAltcha — real cryptographic verification', () => {
  beforeEach(() => {
    vi.stubEnv('COMMENTS_ANDROID_ALTCHA_HMAC_SECRET', TEST_SECRET)
    vi.stubEnv('COMMENTS_ANDROID_ALTCHA_COST', '1000')
  })

  it('accepts a genuine solution once and rejects replay of the same nonce', async () => {
    const { payload, collection } = createPayloadStub()
    const { token } = await createSolvedToken()

    const firstResult = await verifyAndroidCommentAltcha(token, payload)
    const secondResult = await verifyAndroidCommentAltcha(token, payload)

    expect(firstResult).toBe('valid')
    expect(secondResult).toBe('invalid')
    expect(collection.insertOne).toHaveBeenCalledTimes(2)
  }, 60_000)

  it('rejects a challenge with a tampered HMAC signature', async () => {
    const { payload, collection } = createPayloadStub()
    const { challenge, solution } = await createSolvedToken()

    const tamperedChallenge = {
      ...challenge,
      signature: '0'.repeat(64),
    }

    const token = Buffer.from(
      JSON.stringify({
        challenge: tamperedChallenge,
        solution,
      }),
      'utf8',
    ).toString('base64')

    const result = await verifyAndroidCommentAltcha(token, payload)

    expect(result).toBe('invalid')
    expect(collection.insertOne).not.toHaveBeenCalled()
  }, 60_000)
})
