type TurnstileResponse = {
  success?: boolean
  challenge_ts?: string
  hostname?: string
  action?: string
}

export type TurnstileVerification = 'valid' | 'invalid' | 'unavailable'

export async function verifyCommentTurnstile(
  token: string,
  expectedHostname: string,
  remoteIP?: string,
): Promise<TurnstileVerification> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) return 'unavailable'
  if (!token || token.length > 2048) return 'invalid'

  const body = new URLSearchParams({
    secret,
    response: token,
  })
  if (remoteIP) body.set('remoteip', remoteIP)

  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(5000),
      cache: 'no-store',
    })

    if (!response.ok) return 'unavailable'
    const result = (await response.json()) as TurnstileResponse
    if (
      result.success !== true ||
      result.hostname !== expectedHostname ||
      result.action !== 'comments' ||
      !result.challenge_ts
    ) {
      return 'invalid'
    }

    const challengeTime = Date.parse(result.challenge_ts)
    const age = Date.now() - challengeTime
    if (!Number.isFinite(challengeTime) || age < -30_000 || age > 5 * 60_000) {
      return 'invalid'
    }

    return 'valid'
  } catch {
    return 'unavailable'
  }
}
