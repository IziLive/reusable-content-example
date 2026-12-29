import { NextRequest, NextResponse } from 'next/server'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import {
  getAndroidCommentIdentity,
  isValidAndroidInstallationId,
} from '@/utilities/androidCommentIdentity'

export async function GET(request: NextRequest) {
  const installationId = request.nextUrl.searchParams.get('installationId')?.trim() || ''

  if (!isValidAndroidInstallationId(installationId)) {
    return NextResponse.json(
      { error: 'Некорректный идентификатор установки.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  try {
    const payload = await getPayload({ config: configPromise })
    const result = await getAndroidCommentIdentity(payload, installationId)

    if (result.status === 'unavailable') {
      return NextResponse.json(
        { error: 'Не удалось загрузить имя установки.' },
        { status: 503, headers: { 'Cache-Control': 'no-store' } },
      )
    }

    return NextResponse.json(
      { authorName: result.identity?.displayName ?? null },
      { status: 200, headers: { 'Cache-Control': 'no-store, private' } },
    )
  } catch {
    return NextResponse.json(
      { error: 'Сервис комментариев временно недоступен.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    )
  }
}
