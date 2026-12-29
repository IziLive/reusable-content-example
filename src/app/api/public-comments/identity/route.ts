import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import {
  getAndroidCommentIdentity,
  isValidAndroidInstallationId,
} from '@/utilities/androidCommentIdentity'

const COOKIE_NAME = 'izilive_comment_browser_id'
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365

export async function GET(request: NextRequest) {
  const existingId = request.cookies.get(COOKIE_NAME)?.value || ''
  const cookieReady = isValidAndroidInstallationId(existingId)
  const browserId = cookieReady ? existingId : randomUUID()

  let authorName: string | null = null

  if (cookieReady) {
    try {
      const payload = await getPayload({ config: configPromise })
      const result = await getAndroidCommentIdentity(payload, browserId)

      if (result.status === 'unavailable') {
        return NextResponse.json(
          { error: 'Не удалось проверить закреплённое имя.' },
          { status: 503, headers: { 'Cache-Control': 'no-store, private' } },
        )
      }

      authorName = result.identity?.displayName || null
    } catch {
      return NextResponse.json(
        { error: 'Внутренняя ошибка сервера.' },
        { status: 500, headers: { 'Cache-Control': 'no-store, private' } },
      )
    }
  }

  const response = NextResponse.json(
    { cookieReady, authorName },
    { headers: { 'Cache-Control': 'no-store, private' } },
  )

  if (!cookieReady) {
    response.cookies.set(COOKIE_NAME, browserId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: COOKIE_MAX_AGE,
    })
  }

  return response
}