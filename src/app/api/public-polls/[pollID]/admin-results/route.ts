import { NextRequest, NextResponse } from 'next/server'
import configPromise from '@payload-config'
import { getPayload } from 'payload'

type PollOption = { id?: string | null; label?: string | null }

export async function GET(request: NextRequest, context: { params: Promise<{ pollID: string }> }) {
  const payload = await getPayload({ config: configPromise })
  const auth = await payload.auth({ headers: request.headers, canSetHeaders: false })

  if (!auth.user) {
    return NextResponse.json({ error: 'Требуется авторизация.' }, { status: 401 })
  }

  const { pollID } = await context.params
  const poll = await payload.findByID({
    collection: 'polls',
    id: pollID,
    depth: 0,
    user: auth.user,
    overrideAccess: false,
  }).catch(() => null)

  if (!poll) {
    return NextResponse.json({ error: 'Опрос не найден.' }, { status: 404 })
  }

  const database = payload.db.connection.db
  if (!database) {
    return NextResponse.json({ error: 'База данных недоступна.' }, { status: 503 })
  }

  const votes = database.collection('poll_votes')
  const pollKey = String(poll.id)
  const rows = await votes.aggregate([
    { $match: { pollID: pollKey } },
    { $unwind: '$optionIDs' },
    { $group: { _id: '$optionIDs', votes: { $sum: 1 } } },
  ]).toArray()
  const counts = new Map(rows.map((row) => [String(row._id), Number(row.votes)]))
  const totalVoters = await votes.countDocuments({ pollID: pollKey })
  const options = ((poll.options || []) as PollOption[]).map((option) => {
    const optionID = String(option.id || '')
    const count = counts.get(optionID) || 0
    return {
      id: optionID,
      label: option.label || '',
      votes: count,
      percent: totalVoters ? Math.round((count / totalVoters) * 100) : 0,
    }
  })

  return NextResponse.json({
    question: poll.question,
    totalVoters,
    selectionMode: poll.selectionMode || 'single',
    options,
  }, { headers: { 'Cache-Control': 'no-store, private' } })
}
