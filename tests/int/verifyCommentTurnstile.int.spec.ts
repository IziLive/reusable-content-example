import { afterEach, describe, expect, it, vi } from 'vitest'
import { verifyCommentTurnstile } from '@/utilities/verifyCommentTurnstile'

const validResult = () => ({
  success: true,
  hostname: 'payload.nonventra.space',
  action: 'comments',
  challenge_ts: new Date().toISOString(),
})

describe('Comment Turnstile verification', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('accepts a fresh token for the expected hostname and action', async () => {
    vi.stubEnv('TURNSTILE_SECRET_KEY', 'test-secret')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify(validResult()), { status: 200 }),
    ))

    await expect(
      verifyCommentTurnstile('test-token', 'payload.nonventra.space'),
    ).resolves.toBe('valid')
  })

  it('rejects a token for another hostname or action', async () => {
    vi.stubEnv('TURNSTILE_SECRET_KEY', 'test-secret')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ...validResult(), hostname: 'evil.example' }), { status: 200 }),
    ))

    await expect(
      verifyCommentTurnstile('test-token', 'payload.nonventra.space'),
    ).resolves.toBe('invalid')
  })

  it('rejects expired challenge timestamps', async () => {
    vi.stubEnv('TURNSTILE_SECRET_KEY', 'test-secret')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        ...validResult(),
        challenge_ts: new Date(Date.now() - 6 * 60_000).toISOString(),
      }), { status: 200 }),
    ))

    await expect(
      verifyCommentTurnstile('test-token', 'payload.nonventra.space'),
    ).resolves.toBe('invalid')
  })

  it('fails closed when the secret or verification service is unavailable', async () => {
    await expect(
      verifyCommentTurnstile('test-token', 'payload.nonventra.space'),
    ).resolves.toBe('unavailable')

    vi.stubEnv('TURNSTILE_SECRET_KEY', 'test-secret')
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network error')))
    await expect(
      verifyCommentTurnstile('test-token', 'payload.nonventra.space'),
    ).resolves.toBe('unavailable')
  })
})
