import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Payload } from 'payload'
import { getPayload } from 'payload'
import { POST } from '@/app/api/public-comments/android/route'
import { enforceCommentRateLimit } from '@/utilities/enforceCommentRateLimit'
import { getAndroidCommentsCaptchaSettings } from '@/utilities/getAndroidCommentsCaptchaSettings'
import { verifyAndroidCommentAltcha } from '@/utilities/verifyAndroidCommentAltcha'
import { assessCommentRisk } from '@/utilities/assessCommentRisk'

vi.mock('@payload-config', () => ({ default: Promise.resolve({}) }))
vi.mock('payload', () => ({ getPayload: vi.fn() }))
vi.mock('@/utilities/enforceCommentRateLimit', () => ({ enforceCommentRateLimit: vi.fn() }))
vi.mock('@/utilities/getAndroidCommentsCaptchaSettings', () => ({ getAndroidCommentsCaptchaSettings: vi.fn() }))
vi.mock('@/utilities/verifyAndroidCommentAltcha', () => ({ verifyAndroidCommentAltcha: vi.fn() }))
vi.mock('@/utilities/assessCommentRisk', () => ({ assessCommentRisk: vi.fn() }))
vi.mock('@/utilities/verifyCommentTurnstile', () => ({ verifyCommentTurnstile: vi.fn() }))
vi.mock('@/utilities/verifyCommentAltcha', () => ({ verifyCommentAltcha: vi.fn() }))
vi.mock('@/utilities/getCommentsCaptchaMode', () => ({ getCommentsCaptchaMode: vi.fn() }))

const settings = { mode: 'adaptive' as 'off' | 'adaptive' | 'required', provider: 'altcha' as const }

function setupPayload() {
  const findByID = vi.fn(async () => ({
    id: 'page-1',
    _status: 'published',
    commentsEnabled: true,
  }))
  const find = vi.fn(async () => ({ docs: [], hasNextPage: false, nextPage: null }))
  const create = vi.fn(async () => ({ id: 'android-comment' }))
  const payload = { findByID, find, create }
  vi.mocked(getPayload).mockResolvedValue(payload as unknown as Payload)
  return payload
}

function request(input: Record<string, unknown> = {}) {
  return new NextRequest('https://payload.nonventra.space/api/public-comments/android', {
    method: 'POST',
    headers: {
      origin: 'https://payload.nonventra.space',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      pageID: 'page-1',
      authorName: 'Android автор',
      body: 'Комментарий из приложения',
      formElapsedMs: 5000,
      ...input,
    }),
  })
}

describe('Android comments CAPTCHA policy', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    settings.mode = 'adaptive'
    vi.mocked(getAndroidCommentsCaptchaSettings).mockReturnValue(settings)
    vi.mocked(enforceCommentRateLimit).mockResolvedValue(
      'ok' as Awaited<ReturnType<typeof enforceCommentRateLimit>>,
    )
    vi.mocked(verifyAndroidCommentAltcha).mockResolvedValue('valid')
    vi.mocked(assessCommentRisk).mockReturnValue({
      score: 0,
      status: 'published',
      reason: 'low-risk',
    } as ReturnType<typeof assessCommentRisk>)
  })

  it('accepts a low-risk comment without CAPTCHA in adaptive mode', async () => {
    const payload = setupPayload()
    const response = await POST(request())
    expect(response.status).toBe(201)
    expect(payload.create).toHaveBeenCalledOnce()
    expect(verifyAndroidCommentAltcha).not.toHaveBeenCalled()
  })

  it('requires CAPTCHA at score 2', async () => {
    const payload = setupPayload()
    vi.mocked(assessCommentRisk).mockReturnValue({
      score: 2, status: 'pending', reason: 'suspicious-content',
    } as ReturnType<typeof assessCommentRisk>)

    const response = await POST(request())
    expect(response.status).toBe(428)
    await expect(response.json()).resolves.toMatchObject({ code: 'CAPTCHA_REQUIRED' })
    expect(payload.create).not.toHaveBeenCalled()
  })

  it('accepts an adaptive comment after valid CAPTCHA', async () => {
    const payload = setupPayload()
    vi.mocked(assessCommentRisk).mockReturnValue({
      score: 2, status: 'pending', reason: 'suspicious-content',
    } as ReturnType<typeof assessCommentRisk>)

    const response = await POST(request({ captchaToken: 'valid-android-token' }))
    expect(response.status).toBe(201)
    expect(verifyAndroidCommentAltcha).toHaveBeenCalledOnce()
    expect(payload.create).toHaveBeenCalledOnce()
  })

  it('requires CAPTCHA for every comment in required mode', async () => {
    const payload = setupPayload()
    settings.mode = 'required'
    const response = await POST(request())
    expect(response.status).toBe(428)
    expect(payload.create).not.toHaveBeenCalled()
  })

  it('does not use CAPTCHA in off mode', async () => {
    const payload = setupPayload()
    settings.mode = 'off'
    const response = await POST(request())
    expect(response.status).toBe(201)
    expect(verifyAndroidCommentAltcha).not.toHaveBeenCalled()
    expect(payload.create).toHaveBeenCalledOnce()
  })

  it('fails closed for invalid Android settings', async () => {
    setupPayload()
    vi.mocked(getAndroidCommentsCaptchaSettings).mockReturnValue(null)
    const response = await POST(request())
    expect(response.status).toBe(503)
    expect(enforceCommentRateLimit).not.toHaveBeenCalled()
  })

  it('rejects invalid Android CAPTCHA', async () => {
    const payload = setupPayload()
    settings.mode = 'required'
    vi.mocked(verifyAndroidCommentAltcha).mockResolvedValue('invalid')
    const response = await POST(request({ captchaToken: 'bad-token' }))
    expect(response.status).toBe(403)
    expect(payload.create).not.toHaveBeenCalled()
  })

  it('returns 503 when Android CAPTCHA verifier is unavailable', async () => {
    const payload = setupPayload()
    settings.mode = 'required'
    vi.mocked(verifyAndroidCommentAltcha).mockResolvedValue('unavailable')
    const response = await POST(request({ captchaToken: 'test-token' }))
    expect(response.status).toBe(503)
    expect(payload.create).not.toHaveBeenCalled()
  })
})