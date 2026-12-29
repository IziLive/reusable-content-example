import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Payload } from 'payload'
import { getPayload } from 'payload'

import { POST } from '@/app/api/admin/comments/[id]/release-android-name/route'
import {
  isValidAndroidInstallationId,
  releaseActiveAndroidCommentIdentity,
} from '@/utilities/androidCommentIdentity'

vi.mock('@payload-config', () => ({
  default: Promise.resolve({}),
}))

vi.mock('payload', () => ({
  getPayload: vi.fn(),
}))

vi.mock('@/utilities/androidCommentIdentity', () => ({
  isValidAndroidInstallationId: vi.fn(),
  releaseActiveAndroidCommentIdentity: vi.fn(),
}))

const INSTALLATION_ID = '123e4567-e89b-42d3-a456-426614174000'
const COMMENT_ID = '507f1f77bcf86cd799439011'

function setup(options: {
  authenticated?: boolean
  collection?: string
  comment?: Record<string, unknown> | null
} = {}) {
  const auth = vi.fn().mockResolvedValue({
    user: options.authenticated === false
      ? null
      : {
          id: 'admin-1',
          collection: options.collection || 'users',
        },
  })

  const findByID = vi.fn().mockResolvedValue(
    options.comment === undefined
      ? {
          id: COMMENT_ID,
          installationId: INSTALLATION_ID,
          authorName: 'Тестовый автор',
        }
      : options.comment,
  )

  const payload = { auth, findByID }

  vi.mocked(getPayload).mockResolvedValue(payload as unknown as Payload)

  return { payload, auth, findByID }
}

function request() {
  return new NextRequest(
    `https://payload.nonventra.space/api/admin/comments/${COMMENT_ID}/release-android-name`,
    {
      method: 'POST',
      headers: {
        accept: 'application/json',
      },
    },
  )
}

function context() {
  return {
    params: Promise.resolve({ id: COMMENT_ID }),
  }
}

describe('Admin API: release Android comment author name', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    vi.mocked(isValidAndroidInstallationId).mockImplementation(
      (value: string) =>
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value),
    )

    vi.mocked(releaseActiveAndroidCommentIdentity).mockResolvedValue({
      status: 'released',
      displayName: 'Тестовый автор',
    })
  })

  it('rejects unauthenticated requests before reading the comment', async () => {
    const { findByID } = setup({ authenticated: false })

    const response = await POST(request(), context())

    expect(response.status).toBe(401)
    expect(findByID).not.toHaveBeenCalled()
    expect(releaseActiveAndroidCommentIdentity).not.toHaveBeenCalled()
  })

  it('rejects authenticated users outside the Payload users collection', async () => {
    const { findByID } = setup({ collection: 'customers' })

    const response = await POST(request(), context())

    expect(response.status).toBe(401)
    expect(findByID).not.toHaveBeenCalled()
    expect(releaseActiveAndroidCommentIdentity).not.toHaveBeenCalled()
  })

  it('returns 404 when the comment is missing or inaccessible', async () => {
    const { findByID } = setup({ comment: null })

    const response = await POST(request(), context())

    expect(response.status).toBe(404)
    expect(findByID).toHaveBeenCalledWith(expect.objectContaining({
      collection: 'comments',
      id: COMMENT_ID,
      depth: 0,
      overrideAccess: false,
      user: expect.objectContaining({
        id: 'admin-1',
        collection: 'users',
      }),
    }))
    expect(releaseActiveAndroidCommentIdentity).not.toHaveBeenCalled()
  })

  it('rejects comments without a valid Android installation ID', async () => {
    setup({
      comment: {
        id: COMMENT_ID,
        installationId: 'invalid-installation-id',
      },
    })

    const response = await POST(request(), context())

    expect(response.status).toBe(400)
    expect(releaseActiveAndroidCommentIdentity).not.toHaveBeenCalled()
  })

  it('releases the identity and returns the display name with private headers', async () => {
    const { payload } = setup()

    const response = await POST(request(), context())

    expect(response.status).toBe(200)
    expect(response.headers.get('Cache-Control')).toBe('no-store, private')
    await expect(response.json()).resolves.toEqual({
      released: true,
      displayName: 'Тестовый автор',
    })

    expect(isValidAndroidInstallationId).toHaveBeenCalledWith(INSTALLATION_ID)
    expect(releaseActiveAndroidCommentIdentity).toHaveBeenCalledWith(
      payload,
      INSTALLATION_ID,
    )
  })

  it('returns released false when the identity was already released', async () => {
    setup()

    vi.mocked(releaseActiveAndroidCommentIdentity).mockResolvedValue({
      status: 'not-found',
    })

    const response = await POST(request(), context())

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      released: false,
    })
  })

  it('returns 503 when the identity store is unavailable', async () => {
    setup()

    vi.mocked(releaseActiveAndroidCommentIdentity).mockResolvedValue({
      status: 'unavailable',
    })

    const response = await POST(request(), context())

    expect(response.status).toBe(503)
    await expect(response.json()).resolves.toMatchObject({
      error: expect.any(String),
    })
  })

  it('returns 500 when an unexpected server error occurs', async () => {
    const { auth } = setup()
    auth.mockRejectedValue(new Error('Unexpected authentication failure'))

    const response = await POST(request(), context())

    expect(response.status).toBe(500)
    await expect(response.json()).resolves.toMatchObject({
      error: expect.any(String),
    })
  })
})