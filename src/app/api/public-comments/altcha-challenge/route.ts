import { NextResponse } from 'next/server'
import { createCommentAltchaChallenge } from '@/utilities/verifyCommentAltcha'
import { getCommentsCaptchaMode } from '@/utilities/getCommentsCaptchaMode'

export const dynamic = 'force-dynamic'

export async function GET() {
  if (getCommentsCaptchaMode() !== 'altcha') {
    return NextResponse.json({ error: 'Проверка ALTCHA не включена.' }, { status: 404 })
  }

  try {
    const challenge = await createCommentAltchaChallenge()
    return NextResponse.json(challenge, {
      headers: {
        'Cache-Control': 'no-store, private',
        Vary: 'Cookie',
      },
    })
  } catch {
    return NextResponse.json(
      { error: 'Проверка защиты временно недоступна.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    )
  }
}
