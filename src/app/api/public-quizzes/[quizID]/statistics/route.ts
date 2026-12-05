import { NextRequest, NextResponse } from 'next/server'
import configPromise from '@payload-config'
import { getPayload } from 'payload'

export async function GET(request: NextRequest, context: { params: Promise<{ quizID: string }> }) {
  const { quizID } = await context.params
  const payload = await getPayload({ config: configPromise })
  const auth = await payload.auth({ headers: request.headers, canSetHeaders: false })
  if (!auth.user) return NextResponse.json({ error: 'Требуется авторизация.' }, { status: 401 })
  const quiz = await payload.findByID({ collection: 'quizzes', id: quizID, depth: 0, user: auth.user, overrideAccess: false }).catch(() => null)
  if (!quiz) return NextResponse.json({ error: 'Тест не найден.' }, { status: 404 })
  const db = payload.db.connection.db
  if (!db) return NextResponse.json({ error: 'База данных недоступна.' }, { status: 503 })
  const collection = db.collection('quiz_attempts')
  const match = { quizID: String(quizID), status: 'completed' }
  const [attempts, average, passed] = await Promise.all([
    collection.countDocuments(match),
    collection.aggregate([{ $match: match }, { $group: { _id: null, value: { $avg: '$percent' } } }]).toArray(),
    collection.countDocuments({ ...match, passed: true }),
  ])
  return NextResponse.json({ attempts, averagePercent: Math.round(average[0]?.value || 0), passed }, { headers: { 'Cache-Control': 'no-store, private' } })
}
