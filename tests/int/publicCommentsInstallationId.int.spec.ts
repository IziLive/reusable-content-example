import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Payload } from 'payload'
import { getPayload } from 'payload'
import { GET, POST } from '@/app/api/public-comments/route'
import { enforceCommentRateLimit } from '@/utilities/enforceCommentRateLimit'
import { verifyCommentTurnstile } from '@/utilities/verifyCommentTurnstile'
import { getCommentsCaptchaMode } from '@/utilities/getCommentsCaptchaMode'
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

vi.mock('@/utilities/verifyCommentTurnstile', () => ({
  verifyCommentTurnstile: vi.fn(),
}))

vi.mock('@/utilities/verifyCommentAltcha', () => ({
  verifyCommentAltcha: vi.fn(),
}))

vi.mock('@/utilities/getCommentsCaptchaMode', () => ({
  getCommentsCaptchaMode: vi.fn(),
}))

vi.mock('@/utilities/assessCommentRisk', () => ({
  assessCommentRisk: vi.fn(),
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
const OTHER_INSTALLATION_ID = '223e4567-e89b-42d3-a456-426614174000'

const publishedPage = {
  id: 'page-1',
  _status: 'published',
  commentsEnabled: true,
}

function setupPayload() {
  const findByID = vi.fn(
    async (_args: { collection: string; id: string }) => publishedPage as unknown,
  )
  const find = vi.fn(
    async (_args: Record<string, unknown>) => ({
      docs: [] as Record<string, unknown>[],
      hasNextPage: false,
      nextPage: null,
    }),
  )
  const create = vi.fn(
    async (_args: Record<string, unknown>) => ({ id: 'created-comment' }),
  )

  const payload = { findByID, find, create }

  vi.mocked(getPayload).mockResolvedValue(payload as unknown as Payload)

  return payload
}

function postRequest(input: Record<string, unknown>, browserCookie?: string) {
  return new NextRequest('https://payload.nonventra.space/api/public-comments', {
    method: 'POST',
    headers: {
      origin: 'https://payload.nonventra.space',
      'content-type': 'application/json',
      ...(browserCookie
        ? { cookie: `izilive_comment_browser_id=${browserCookie}` }
        : {}),
    },
    body: JSON.stringify({
      pageID: 'page-1',
      authorName: 'Тестовый автор',
      body: 'Тестовый комментарий',
      captchaToken: 'test-token',
      formElapsedMs: 5000,
      ...input,
    }),
  })
}

describe('Public comments installation ID', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    vi.mocked(getCommentsCaptchaMode).mockReturnValue('turnstile')
    vi.mocked(enforceCommentRateLimit).mockResolvedValue(
      'ok' as Awaited<ReturnType<typeof enforceCommentRateLimit>>,
    )
    vi.mocked(verifyCommentTurnstile).mockResolvedValue('valid')
    vi.mocked(assessCommentRisk).mockReturnValue({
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
        displayName: 'Тестовый автор',
        normalizedName: 'тестовый автор',
        state: 'pending',
        claimToken: 'claim-token-1',
      },
    })

    vi.mocked(activateAndroidCommentIdentity).mockResolvedValue('ok')
    vi.mocked(releaseAndroidCommentIdentity).mockResolvedValue(undefined)
  })

  it('returns isOwn without exposing installation IDs in GET', async () => {
    const payload = setupPayload()

    payload.find
      .mockResolvedValueOnce({
        docs: [{
          id: 'own-comment',
          authorName: 'Автор',
          body: 'Мой комментарий',
          createdAt: '2026-01-01T10:00:00.000Z',
          parent: null,
          installationId: INSTALLATION_ID,
        }],
        hasNextPage: false,
        nextPage: null,
      })
      .mockResolvedValueOnce({
        docs: [{
          id: 'other-comment',
          authorName: 'Другой автор',
          body: 'Ответ',
          createdAt: '2026-01-01T11:00:00.000Z',
          parent: 'own-comment',
          installationId: OTHER_INSTALLATION_ID,
        }],
        hasNextPage: false,
        nextPage: null,
      })

    const response = await GET(new NextRequest(
      `https://payload.nonventra.space/api/public-comments?pageID=page-1&installationId=${INSTALLATION_ID}`,
    ))

    expect(response.status).toBe(200)

    const result = await response.json()
    expect(result.docs).toHaveLength(2)
    expect(result.docs[0]).toMatchObject({
      id: 'own-comment',
      isOwn: true,
    })
    expect(result.docs[1]).toMatchObject({
      id: 'other-comment',
      isOwn: false,
    })

    const serialized = JSON.stringify(result)
    expect(serialized).not.toContain(INSTALLATION_ID)
    expect(serialized).not.toContain(OTHER_INSTALLATION_ID)
  })

  it('marks comments as not own when installation ID is absent', async () => {
    const payload = setupPayload()

    payload.find.mockResolvedValueOnce({
      docs: [{
        id: 'legacy-comment',
        authorName: 'Старый автор',
        body: 'Старый комментарий',
        createdAt: '2026-01-01T10:00:00.000Z',
        parent: null,
        installationId: INSTALLATION_ID,
      }],
      hasNextPage: false,
      nextPage: null,
    })

    const response = await GET(new NextRequest(
      'https://payload.nonventra.space/api/public-comments?pageID=page-1',
    ))

    const result = await response.json()
    expect(result.docs[0].isOwn).toBe(false)
    expect(result.docs[0]).not.toHaveProperty('installationId')
  })

  it('rejects a malformed installation ID in POST', async () => {
    setupPayload()

    const response = await POST(postRequest({
      installationId: 'not-a-uuid',
    }))

    expect(response.status).toBe(400)
    expect(getPayload).not.toHaveBeenCalled()
  })

  it('accepts a website comment without installation ID', async () => {
    const payload = setupPayload()

    const response = await POST(postRequest({}))

    expect(response.status).toBe(201)
    expect(payload.create).toHaveBeenCalledOnce()

    const createdData = payload.create.mock.calls[0]?.[0].data
    expect(createdData).toBeDefined()
    expect(createdData).not.toHaveProperty('installationId')
  })

  it('requires explicit consent before creating a website identity', async () => {
    const payload = setupPayload()

    const response = await POST(postRequest({}, INSTALLATION_ID))

    expect(response.status).toBe(428)
    await expect(response.json()).resolves.toMatchObject({
      code: 'IDENTITY_CONSENT_REQUIRED',
    })
    expect(claimAndroidCommentIdentity).not.toHaveBeenCalled()
    expect(payload.create).not.toHaveBeenCalled()
  })
  it('stores the browser cookie ID when submitting a website comment', async () => {
    const payload = setupPayload()

    const response = await POST(postRequest({ identityConsent: true }, INSTALLATION_ID))

    expect(response.status).toBe(201)

    const createdData = payload.create.mock.calls[0]?.[0].data
    expect(createdData).toMatchObject({
      installationId: INSTALLATION_ID,
      page: 'page-1',
      authorName: 'Тестовый автор',
    })
  })

  it('rejects a reply to own comment from the same browser cookie', async () => {
    const payload = setupPayload()

    payload.findByID.mockImplementation(async ({ collection }) => {
      if (collection === 'pages') return publishedPage
      return {
        id: 'parent-comment',
        status: 'published',
        page: 'page-1',
        parent: null,
        installationId: INSTALLATION_ID,
      }
    })

    const response = await POST(postRequest({ parentID: 'parent-comment' }, INSTALLATION_ID))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({
      error: 'Нельзя отвечать на собственный комментарий с этой установки.',
    })
    expect(enforceCommentRateLimit).not.toHaveBeenCalled()
    expect(payload.create).not.toHaveBeenCalled()
  })

  it('allows a reply to a legacy comment using the browser cookie ID', async () => {
    const payload = setupPayload()

    payload.findByID.mockImplementation(async ({ collection }) => {
      if (collection === 'pages') return publishedPage
      return {
        id: 'legacy-parent',
        status: 'published',
        page: 'page-1',
        parent: null,
      }
    })

    const response = await POST(postRequest({ parentID: 'legacy-parent', identityConsent: true }, INSTALLATION_ID))

    expect(response.status).toBe(201)

    const createdData = payload.create.mock.calls[0]?.[0].data
    expect(createdData).toMatchObject({
      installationId: INSTALLATION_ID,
      parent: 'legacy-parent',
    })
  })
})
