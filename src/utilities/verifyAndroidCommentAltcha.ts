import { createChallenge, verifySolution } from 'altcha-lib'
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2'
import type { Challenge, Solution } from 'altcha-lib'
import type { Payload } from 'payload'

type AltchaChallenge = {
  parameters?: {
    nonce?: unknown
    expiresAt?: unknown
    data?: Record<string, unknown>
  }
  signature?: unknown
}

type AltchaSolution = {
  counter?: unknown
  derivedKey?: unknown
}

type AltchaPayload = {
  challenge?: AltchaChallenge
  solution?: AltchaSolution
}

export type AndroidAltchaVerification = 'valid' | 'invalid' | 'unavailable'

const USED_CHALLENGES_COLLECTION = 'comment_android_altcha_used'
const indexPromises = new WeakMap<object, Promise<void>>()

const getSecret = (): string | null => {
  const secret = process.env.COMMENTS_ANDROID_ALTCHA_HMAC_SECRET
  return secret && secret.length >= 32 ? secret : null
}

const getCost = (): number => {
  const configured = process.env.COMMENTS_ANDROID_ALTCHA_COST
  const cost = configured === undefined ? 5_000 : Number(configured)

  if (!Number.isSafeInteger(cost) || cost < 1_000 || cost > 100_000) {
    throw new Error('COMMENTS_ANDROID_ALTCHA_COST must be an integer between 1000 and 100000.')
  }

  return cost
}

export async function createAndroidCommentAltchaChallenge() {
  const secret = getSecret()
  if (!secret) throw new Error('COMMENTS_ANDROID_ALTCHA_HMAC_SECRET is missing or too short.')

  return createChallenge({
    algorithm: 'PBKDF2/SHA-256',
    cost: getCost(),
    keyPrefix: '00',
    deriveKey,
    expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    hmacSignatureSecret: secret,
    data: { purpose: 'public-comments-android' },
  })
}

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  (error as { code?: unknown }).code === 11000

export async function verifyAndroidCommentAltcha(
  token: string,
  payload: Payload,
): Promise<AndroidAltchaVerification> {
  const secret = getSecret()

  if (!secret) {
    console.error('[comments:android-altcha] Android ALTCHA secret is missing or too short')
    return 'unavailable'
  }

  if (!token || token.length > 12_000) return 'invalid'

  let decoded: AltchaPayload
  try {
    decoded = JSON.parse(Buffer.from(token, 'base64').toString('utf8')) as AltchaPayload
  } catch {
    return 'invalid'
  }

  const challenge = decoded.challenge
  const solution = decoded.solution
  const parameters = challenge?.parameters
  const nonce = parameters?.nonce
  const expiresAt = parameters?.expiresAt

  if (
    !challenge ||
    !solution ||
    typeof nonce !== 'string' ||
    nonce.length < 16 ||
    nonce.length > 256 ||
    parameters?.data?.purpose !== 'public-comments-android' ||
    typeof expiresAt !== 'number' ||
    !Number.isFinite(expiresAt) ||
    expiresAt * 1000 <= Date.now() ||
    !Number.isInteger(solution.counter) ||
    typeof solution.derivedKey !== 'string' ||
    !/^[a-f0-9]+$/i.test(solution.derivedKey)
  ) {
    return 'invalid'
  }

  let verified = false
  try {
    const result = await verifySolution({
      challenge: challenge as unknown as Challenge,
      solution: solution as unknown as Solution,
      deriveKey,
      hmacSignatureSecret: secret,
    })
    verified = result.verified === true
  } catch {
    return 'invalid'
  }

  if (!verified) return 'invalid'

  const database = payload.db.connection.db
  if (!database) return 'unavailable'

  const collection = database.collection(USED_CHALLENGES_COLLECTION)
  let indexPromise = indexPromises.get(database)

  if (!indexPromise) {
    indexPromise = Promise.all([
      collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      collection.createIndex({ nonce: 1 }, { unique: true }),
    ])
      .then(() => undefined)
      .catch((error: unknown) => {
        indexPromises.delete(database)
        throw error
      })

    indexPromises.set(database, indexPromise)
  }

  try {
    await indexPromise
    await collection.insertOne({ nonce, expiresAt: new Date(expiresAt * 1000) })
    return 'valid'
  } catch (error) {
    if (isDuplicateKeyError(error)) return 'invalid'
    console.error('[comments:android-altcha] challenge replay storage unavailable')
    return 'unavailable'
  }
}