type TurnstileResponse = {
  success?: boolean
  challenge_ts?: string
  hostname?: string
  action?: string
  'error-codes'?: string[]
}

export type TurnstileVerification = 'valid' | 'invalid' | 'unavailable'

const reject = (
  reason: string,
  details: Record<string, string | boolean | number | string[] | null> = {},
): TurnstileVerification => {
  // Never log the submitted token, secret key, email, or client IP.
  console.warn('[comments:turnstile] verification rejected', { reason, ...details })
  return 'invalid'
}

export async function verifyCommentTurnstile(
  token: string,
  expectedHostname: string,
  remoteIP?: string,
): Promise<TurnstileVerification> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) {
    console.error('[comments:turnstile] TURNSTILE_SECRET_KEY is missing')
    return 'unavailable'
  }
  if (!token || token.length > 2048) {
    return reject('token_missing_or_too_long', { tokenPresent: Boolean(token) })
  }

  const body = new URLSearchParams({ secret, response: token })
  if (remoteIP) body.set('remoteip', remoteIP)

  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(5000),
      cache: 'no-store',
    })

    if (!response.ok) {
      console.error('[comments:turnstile] Siteverify returned HTTP error', { status: response.status })
      return 'unavailable'
    }

    const result = (await response.json()) as TurnstileResponse
    if (result.success !== true) {
      return reject('siteverify_rejected', {
        errorCodes: Array.isArray(result['error-codes']) ? result['error-codes'] : [],
      })
    }
    if (result.hostname !== expectedHostname) {
      return reject('hostname_mismatch', {
        actualHostname: result.hostname ?? null,
        expectedHostname,
      })
    }
    if (result.action !== 'comments') {
      return reject('action_mismatch', {
        actualAction: result.action ?? null,
        expectedAction: 'comments',
      })
    }
    if (!result.challenge_ts) return reject('challenge_timestamp_missing')

    const challengeTime = Date.parse(result.challenge_ts)
    const age = Date.now() - challengeTime
    if (!Number.isFinite(challengeTime)) return reject('challenge_timestamp_invalid')
    if (age < -30_000 || age > 5 * 60_000) {
      return reject('challenge_timestamp_out_of_range', { ageMs: age })
    }

    return 'valid'
  } catch (error) {
    console.error('[comments:turnstile] Siteverify request failed', {
      errorName: error instanceof Error ? error.name : 'UnknownError',
    })
    return 'unavailable'
  }
}
