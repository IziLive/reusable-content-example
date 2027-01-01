import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

const COOKIE_LIFETIME_SECONDS = 30 * 60

function getSigningSecret(): string | null {
  const secret = process.env.PREVIEW_SECRET
  return secret && secret.length > 0 ? secret : null
}

export function createLivePreviewCookieValue(): string {
  const secret = getSigningSecret()

  if (!secret) {
    throw new Error('PREVIEW_SECRET is required for Live Preview access.')
  }

  const expiresAt = Math.floor(Date.now() / 1000) + COOKIE_LIFETIME_SECONDS
  const nonce = randomBytes(16).toString('hex')
  const payload = `${expiresAt}.${nonce}`
  const signature = createHmac('sha256', secret).update(payload).digest('hex')

  return `${payload}.${signature}`
}

export function hasValidLivePreviewCookie(value: string | undefined): boolean {
  const secret = getSigningSecret()

  if (!secret || !value) {
    return false
  }

  const match = /^(\d{10})\.([a-f0-9]{32})\.([a-f0-9]{64})$/.exec(value)

  if (!match) {
    return false
  }

  const expiresAt = Number(match[1])
  const now = Math.floor(Date.now() / 1000)

  if (!Number.isSafeInteger(expiresAt) || expiresAt <= now) {
    return false
  }

  if (expiresAt > now + COOKIE_LIFETIME_SECONDS + 60) {
    return false
  }

  const payload = `${match[1]}.${match[2]}`
  const expected = createHmac('sha256', secret).update(payload).digest()
  const supplied = Buffer.from(match[3], 'hex')

  return supplied.length === expected.length && timingSafeEqual(new Uint8Array(supplied), new Uint8Array(expected))
}