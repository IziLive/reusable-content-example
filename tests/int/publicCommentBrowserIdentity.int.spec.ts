import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Payload } from 'payload'
import { getPayload } from 'payload'
import { GET as getPublicComments } from '@/app/api/public-comments/route'
import { GET as getBrowserIdentity } from '@/app/api/public-comments/identity/route'
import { getAndroidCommentIdentity } from '@/utilities/androidCommentIdentity'

vi.mock('@payload-config', () => ({
  default: Promise.resolve({}),
}))

vi.mock('payload', () => ({
  getPayload: vi.fn(),
}))

vi.mock('@/utilities/androidCommentIdentity', () => ({
  getAndroidCommentIdentity: vi.fn(),
  isValidAndroidInstallationId: (value: string) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value),
}))

const COOKIE_NAME = 'izilive_comment_browser_id'
const BROWSER_ID = '123e4567-e89b-42d3-a456-426614174000'
const OTHER_ID = '223e4567-e89b-42d3-a456-426614174000'

function identityRequest(cookie?: string) {
  return new NextRequest(
    'https://payload.nonventra.space/api/public-comments/identity',
    {
      headers: cookie ? { cookie: `${COOKIE_NAME}=${cookie}` } : {},
    },
  )
}

function setupPayload() {
  const payload = {}
  vi.mocked(getPayload).mockResolvedValue(payload as Payload)
  return payload
}

describe('Website browser comment identity', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('creates a persistent HttpOnly browser cookie on the first visit', async () => {
    setupPayload()

    const response = await getBrowserIdentity(identityRequest())

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      cookieReady: false,
      authorName: null,
    })

    const cookie = response.cookies.get(COOKIE_NAME)

    expect(cookie).toBeDefined()
    expect(cookie?.value).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    )
    expect(cookie?.httpOnly).toBe(true)
    expect(cookie?.sameSite).toBe('lax')
    expect(cookie?.path).toBe('/')
    expect(cookie?.maxAge).toBe(60 * 60 * 24 * 365)
    expect(getAndroidCommentIdentity).not.toHaveBeenCalled()
  })

  it('restores the saved author name when the browser returns with its cookie', async () => {
    setupPayload()

    vi.mocked(getAndroidCommentIdentity).mockResolvedValue({
      status: 'ok',
      identity: {
        installationId: BROWSER_ID,
        displayName: 'Закреплённый автор',
        normalizedName: 'закреплённый автор',
        state: 'active',
      },
    })

    const response = await getBrowserIdentity(identityRequest(BROWSER_ID))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      cookieReady: true,
      authorName: 'Закреплённый автор',
    })
    expect(response.cookies.get(COOKIE_NAME)).toBeUndefined()
    expect(getAndroidCommentIdentity).toHaveBeenCalledWith(
      expect.anything(),
      BROWSER_ID,
    )
  })

  it('returns an empty name when the browser has no active identity', async () => {
    setupPayload()

    vi.mocked(getAndroidCommentIdentity).mockResolvedValue({
      status: 'ok',
      identity: null,
    })

    const response = await getBrowserIdentity(identityRequest(BROWSER_ID))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      cookieReady: true,
      authorName: null,
    })
  })

  it('replaces a malformed browser cookie with a new valid identifier', async () => {
    setupPayload()

    const response = await getBrowserIdentity(identityRequest('invalid-cookie'))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      cookieReady: false,
      authorName: null,
    })
    expect(response.cookies.get(COOKIE_NAME)?.value).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    )
    expect(getAndroidCommentIdentity).not.toHaveBeenCalled()
  })

  it('does not claim that cookie storage failed when identity storage is unavailable', async () => {
    setupPayload()

    vi.mocked(getAndroidCommentIdentity).mockResolvedValue({
      status: 'unavailable',
    })

    const response = await getBrowserIdentity(identityRequest(BROWSER_ID))

    expect(response.status).toBe(503)
    await expect(response.json()).resolves.toMatchObject({
      error: expect.any(String),
    })
  })

  it('uses the browser cookie to recognize own comments instead of a different query ID', async () => {
    const findByID = vi.fn().mockResolvedValue({
      id: 'page-1',
      _status: 'published',
      commentsEnabled: true,
    })

    const find = vi.fn()
      .mockResolvedValueOnce({
        docs: [{
          id: 'browser-comment',
          authorName: 'Автор браузера',
          body: 'Комментарий',
          createdAt: '2026-01-01T10:00:00.000Z',
          parent: null,
          installationId: BROWSER_ID,
        }],
        hasNextPage: false,
        nextPage: null,
      })
      .mockResolvedValueOnce({ docs: [] })

    vi.mocked(getPayload).mockResolvedValue({
      findByID,
      find,
    } as unknown as Payload)

    const request = new NextRequest(
      `https://payload.nonventra.space/api/public-comments?pageID=page-1&installationId=${OTHER_ID}`,
      {
        headers: {
          cookie: `${COOKIE_NAME}=${BROWSER_ID}`,
        },
      },
    )

    const response = await getPublicComments(request)

    expect(response.status).toBe(200)

    const result = await response.json()

    expect(result.docs).toHaveLength(1)
    expect(result.docs[0]).toMatchObject({
      id: 'browser-comment',
      isOwn: true,
    })
    expect(JSON.stringify(result)).not.toContain(BROWSER_ID)
    expect(JSON.stringify(result)).not.toContain(OTHER_ID)
  })
})
