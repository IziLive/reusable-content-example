import { NextRequest, NextResponse } from 'next/server'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import {
  isValidAndroidInstallationId,
  releaseActiveAndroidCommentIdentity,
} from '@/utilities/androidCommentIdentity'

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const payload = await getPayload({ config: configPromise })
    const auth = await payload.auth({
      headers: request.headers,
      canSetHeaders: false,
    })

    if (!auth.user || auth.user.collection !== 'users') {
      return NextResponse.json(
        { error: 'Требуется авторизация в админке.' },
        { status: 401 },
      )
    }

    const { id } = await context.params

    const comment = await payload.findByID({
      collection: 'comments',
      id,
      depth: 0,
      user: auth.user,
      overrideAccess: false,
    }).catch(() => null)

    if (!comment) {
      return NextResponse.json(
        { error: 'Комментарий не найден или доступ запрещён.' },
        { status: 404 },
      )
    }

    const installationId = comment.installationId

    if (
      typeof installationId !== 'string' ||
      !isValidAndroidInstallationId(installationId)
    ) {
      return NextResponse.json(
        { error: 'У комментария нет корректного идентификатора автора.' },
        { status: 400 },
      )
    }

    const result = await releaseActiveAndroidCommentIdentity(
      payload,
      installationId,
    )

    if (result.status === 'unavailable') {
      return NextResponse.json(
        { error: 'Не удалось обратиться к хранилищу привязок.' },
        { status: 503 },
      )
    }

    return NextResponse.json(
      {
        released: result.status === 'released',
        ...(result.status === 'released'
          ? { displayName: result.displayName }
          : {}),
      },
      { headers: { 'Cache-Control': 'no-store, private' } },
    )
  } catch {
    return NextResponse.json(
      { error: 'Внутренняя ошибка сервера.' },
      { status: 500 },
    )
  }
}