import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Payload } from 'payload'
import { getPayload } from 'payload'
import { POST } from '@/app/api/public-comments/android/route'
import { enforceCommentRateLimit } from '@/utilities/enforceCommentRateLimit'
import { getAndroidCommentsCaptchaSettings } from '@/utilities/getAndroidCommentsCaptchaSettings'
import { verifyAndroidCommentAltcha } from '@/utilities/verifyAndroidCommentAltcha'
import { assessCommentRisk } from '@/utilities/assessCommentRisk'
import {
  getAndroidCommentIdentity,
  claimAndroidCommentIdentity,
  activateAndroidCommentIdentity,
  releaseAndroidCommentIdentity,
} from '@/utilities/androidCommentIdentity'

vi.mock('@payload-config', () => ({
  default: Promise.resolve({}),
}))

vi.mock('payload', () => ({
  getPayload: vi.fn(),
}))

vi.mock('@/utilities/enforceCommentRateLimit', () => ({
  enforceCommentRateLimit: vi.fn(),
}))

vi.mock('@/utilities/getAndroidCommentsCaptchaSettings', () => ({
  getAndroidCommentsCaptchaSettings: vi.fn(),
}))

vi.mock('@/utilities/verifyAndroidCommentAltcha', () => ({
  verifyAndroidCommentAltcha: vi.fn(),
}))

vi.mock('@/utilities/assessCommentRisk', () => ({
  assessCommentRisk: vi.fn(),
}))

vi.mock('@/utilities/verifyCommentTurnstile', () => ({
  verifyCommentTurnstile: vi.fn(),
}))

vi.mock('@/utilities/verifyCommentAltcha', () => ({
  verifyCommentAltcha: vi.fn(),
}))

vi.mock('@/utilities/getCommentsCaptchaMode', () => ({
  getCommentsCaptchaMode: vi.fn(),
}))

vi.mock('@/utilities/androidCommentIdentity', () => ({
  getAndroidCommentIdentity: vi.fn(),
  claimAndroidCommentIdentity: vi.fn(),
  activateAndroidCommentIdentity: vi.fn(),
  releaseAndroidCommentIdentity: vi.fn(),
  isValidAndroidInstallationId: (value: string) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value),
  normalizeAndroidAuthorName: (value: string) => value,
}))

const INSTALLATION_ID = '123e4567-e89b-42d3-a456-426614174000'

const settings = {
  mode: 'adaptive' as 'off' | 'adaptive' | 'required',
  provider: 'altcha' as const,
}

function setupPayload() {
  const findByID = vi.fn(async () => ({
    id: 'page-1',
    _status: 'published',
    commentsEnabled: true,
  }))

  const find = vi.fn(async () => ({
    docs: [],
    hasNextPage: false,
    nextPage: null,
  }))

  const create = vi.fn(async (_args: { data: Record<string, unknown> }) => ({
    id: 'android-comment',
  }))

  const payload = { findByID, find, create }
  vi.mocked(getPayload).mockResolvedValue(payload as unknown as Payload)

  return payload
}

function request(input: Record<string, unknown> = {}) {
  return new NextRequest(
    'https://payload.nonventra.space/api/public-comments/android',
    {
      method: 'POST',
      headers: {
        origin: 'https://payload.nonventra.space',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        pageID: 'page-1',
        authorName: 'Имя из приложения',
        body: 'Тестовый комментарий',
        installationId: INSTALLATION_ID,
        formElapsedMs: 5000,
        ...input,
      }),
    },
  )
}

describe('Android comment identity POST', () => {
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

    vi.mocked(getAndroidCommentIdentity).mockResolvedValue({
      status: 'ok',
      identity: null,
    })

    vi.mocked(claimAndroidCommentIdentity).mockResolvedValue({
      status: 'ok',
      created: true,
      claimToken: 'claim-token-1',
      identity: {
        installationId: INSTALLATION_ID,
        displayName: 'Имя из приложения',
        normalizedName: 'имя из приложения',
        state: 'pending',
        claimToken: 'claim-token-1',
      },
    })

    vi.mocked(activateAndroidCommentIdentity).mockResolvedValue('ok')
  })

  it('uses the existing bound name instead of a client-supplied name', async () => {
    const payload = setupPayload()

    vi.mocked(getAndroidCommentIdentity).mockResolvedValue({
      status: 'ok',
      identity: {
        installationId: INSTALLATION_ID,
        displayName: 'Закреплённое имя',
        normalizedName: 'закреплённое имя',
      },
    })

    const response = await POST(request({
      authorName: 'Попытка сменить имя',
    }))

    expect(response.status).toBe(201)
    await expect(response.json()).resolves.toMatchObject({
      authorName: 'Закреплённое имя',
    })
    expect(payload.create).toHaveBeenCalledOnce()

    const createdData = payload.create.mock.calls[0]?.[0].data
    expect(createdData).toMatchObject({
      installationId: INSTALLATION_ID,
      authorName: 'Закреплённое имя',
    })

    expect(assessCommentRisk).toHaveBeenCalledWith(
      'Закреплённое имя',
      'Тестовый комментарий',
      false,
    )

    expect(claimAndroidCommentIdentity).not.toHaveBeenCalled()
  })

  it('claims the requested name for a new installation', async () => {
    const payload = setupPayload()

    const response = await POST(request())

    expect(response.status).toBe(201)
    await expect(response.json()).resolves.toMatchObject({
      authorName: 'Имя из приложения',
    })
    expect(claimAndroidCommentIdentity).toHaveBeenCalledWith(
      expect.anything(),
      INSTALLATION_ID,
      'Имя из приложения',
    )

    expect(payload.create).toHaveBeenCalledOnce()
    expect(payload.create.mock.calls[0]?.[0].data).toMatchObject({
      authorName: 'Имя из приложения',
      installationId: INSTALLATION_ID,
    })

    expect(activateAndroidCommentIdentity).toHaveBeenCalledWith(
      expect.anything(),
      INSTALLATION_ID,
      'claim-token-1',
    )
    expect(releaseAndroidCommentIdentity).not.toHaveBeenCalled()
  })

  it('returns 409 when the requested name belongs to another installation', async () => {
    const payload = setupPayload()

    vi.mocked(claimAndroidCommentIdentity).mockResolvedValue({
      status: 'name-taken',
    })

    const response = await POST(request())

    expect(response.status).toBe(409)
    await expect(response.json()).resolves.toMatchObject({
      code: 'AUTHOR_NAME_TAKEN',
    })

    expect(payload.create).not.toHaveBeenCalled()
    expect(releaseAndroidCommentIdentity).not.toHaveBeenCalled()
  })

  it('does not reserve a name before required CAPTCHA succeeds', async () => {
    const payload = setupPayload()
    settings.mode = 'required'

    const response = await POST(request())

    expect(response.status).toBe(428)
    await expect(response.json()).resolves.toMatchObject({
      code: 'CAPTCHA_REQUIRED',
    })

    expect(claimAndroidCommentIdentity).not.toHaveBeenCalled()
    expect(payload.create).not.toHaveBeenCalled()
  })

  it('does not reserve a name when CAPTCHA verification fails', async () => {
    const payload = setupPayload()
    settings.mode = 'required'
    vi.mocked(verifyAndroidCommentAltcha).mockResolvedValue('invalid')

    const response = await POST(request({
      captchaToken: 'invalid-token',
    }))

    expect(response.status).toBe(403)
    expect(claimAndroidCommentIdentity).not.toHaveBeenCalled()
    expect(payload.create).not.toHaveBeenCalled()
  })

  it('releases a newly created identity if comment creation fails', async () => {
    const payload = setupPayload()
    const creationError = new Error('Database write failed')

    payload.create.mockRejectedValue(creationError)

    await expect(POST(request())).rejects.toThrow('Database write failed')

    expect(releaseAndroidCommentIdentity).toHaveBeenCalledWith(
      expect.anything(),
      INSTALLATION_ID,
      'claim-token-1',
    )
  })

  it('does not release an existing identity if comment creation fails', async () => {
    const payload = setupPayload()
    const creationError = new Error('Database write failed')

    vi.mocked(getAndroidCommentIdentity).mockResolvedValue({
      status: 'ok',
      identity: {
        installationId: INSTALLATION_ID,
        displayName: 'Закреплённое имя',
        normalizedName: 'закреплённое имя',
      },
    })

    payload.create.mockRejectedValue(creationError)

    await expect(POST(request())).rejects.toThrow('Database write failed')

    expect(releaseAndroidCommentIdentity).not.toHaveBeenCalled()
  })

  it('does not duplicate a created comment when identity activation is unavailable', async () => {
    const payload = setupPayload()

    vi.mocked(activateAndroidCommentIdentity).mockResolvedValue('unavailable')

    const response = await POST(request())
    const result = await response.json()

    expect(response.status).toBe(201)
    expect(result).toMatchObject({
      authorName: 'Имя из приложения',
    })

    expect(payload.create).toHaveBeenCalledOnce()
    expect(activateAndroidCommentIdentity).toHaveBeenCalledOnce()
    expect(releaseAndroidCommentIdentity).not.toHaveBeenCalled()
  })

  it('fails closed when the identity store is unavailable', async () => {
    const payload = setupPayload()

    vi.mocked(getAndroidCommentIdentity).mockResolvedValue({
      status: 'unavailable',
    })

    const response = await POST(request())

    expect(response.status).toBe(503)
    expect(payload.create).not.toHaveBeenCalled()
    expect(claimAndroidCommentIdentity).not.toHaveBeenCalled()
  })
})