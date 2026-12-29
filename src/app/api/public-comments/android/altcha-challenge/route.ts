import { NextResponse } from 'next/server'
import { createAndroidCommentAltchaChallenge } from '@/utilities/verifyAndroidCommentAltcha'
import { getAndroidCommentsCaptchaSettings } from '@/utilities/getAndroidCommentsCaptchaSettings'

export const dynamic = 'force-dynamic'

export async function GET() {
  const settings = getAndroidCommentsCaptchaSettings()

  if (!settings || settings.mode === 'off') {
    return NextResponse.json(
      { error: 'Проверка Android ALTCHA не включена.' },
      { status: 404, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  try {
    const challenge = await createAndroidCommentAltchaChallenge()
    return NextResponse.json(challenge, {
      headers: {
        'Cache-Control': 'no-store, private',
        Vary: 'Cookie',
      },
    })
  } catch {
    return NextResponse.json(
      { error: 'Проверка защиты Android временно недоступна.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    )
  }
}