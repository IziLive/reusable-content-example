import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import configPromise from '@payload-config'
import { getPayload } from 'payload'

const DEFAULT_PUBLIC_SITE_ORIGIN = 'https://payload.nonventra.space'
const COOKIE_NAME = 'poll_voter'
const COOKIE_MAX_AGE = 60 * 60 * 24 * 400
const VOTES_COLLECTION = 'poll_votes'
let indexesReady: Promise<void> | null = null

type PollOption = { id?: string | null; label?: string | null }
type PollDocument = {
  id: string | number
  question: string
  options?: PollOption[] | null
  selectionMode?: 'single' | 'multiple' | null
  allowVoteChange?: boolean | null
  resultsVisibility?: 'afterVote' | 'always' | 'afterClose' | null
  startsAt?: string | null
  endsAt?: string | null
  status?: 'draft' | 'open' | 'closed' | null
  appearance?: Record<string, unknown> | null
}

const getSecret = () => process.env.PAYLOAD_SECRET || ''

const sign = (token: string) => createHmac('sha256', getSecret()).update(token).digest('hex')

const createVoterCookie = () => {
  const token = randomBytes(32).toString('base64url')
  return `${token}.${sign(token)}`
}

const readVoterCookie = (value?: string) => {
  if (!value || !getSecret()) return null
  const separator = value.lastIndexOf('.')
  if (separator < 1) return null
  const token = value.slice(0, separator)
  const supplied = value.slice(separator + 1)
  const expected = sign(token)
  const suppliedBuffer = Uint8Array.from(Buffer.from(supplied))
  const expectedBuffer = Uint8Array.from(Buffer.from(expected))
  if (suppliedBuffer.length !== expectedBuffer.length || !timingSafeEqual(suppliedBuffer, expectedBuffer)) return null
  return createHash('sha256').update(token).digest('hex')
}

const getOptions = (poll: PollDocument) =>
  (poll.options || []).flatMap((option) =>
    option.id && option.label ? [{ id: String(option.id), label: option.label }] : [],
  )

const hasStarted = (poll: PollDocument, now = Date.now()) =>
  !poll.startsAt || new Date(poll.startsAt).getTime() <= now

const hasEnded = (poll: PollDocument, now = Date.now()) =>
  poll.status === 'closed' || Boolean(poll.endsAt && new Date(poll.endsAt).getTime() < now)

const isOpen = (poll: PollDocument, now = Date.now()) =>
  poll.status === 'open' && hasStarted(poll, now) && !hasEnded(poll, now)

const getVotesCollection = async () => {
  const payload = await getPayload({ config: configPromise })
  const database = payload.db.connection.db
  if (!database) throw new Error('Database connection unavailable')
  const collection = database.collection(VOTES_COLLECTION)
  if (!indexesReady) {
    indexesReady = Promise.all([
      collection.createIndex({ pollID: 1, voterHash: 1 }, { unique: true }),
      collection.createIndex({ pollID: 1 }),
    ]).then(() => undefined).catch((error) => {
      indexesReady = null
      throw error
    })
  }
  await indexesReady
  return { payload, collection }
}

const loadPoll = async (pollID: string): Promise<PollDocument | null> => {
  const payload = await getPayload({ config: configPromise })
  return payload.findByID({
    collection: 'polls',
    id: pollID,
    depth: 0,
    overrideAccess: true,
  }).catch(() => null) as Promise<PollDocument | null>
}

const getResults = async (collection: Awaited<ReturnType<typeof getVotesCollection>>['collection'], pollID: string) => {
  const rows = await collection.aggregate([
    { $match: { pollID } },
    { $unwind: '$optionIDs' },
    { $group: { _id: '$optionIDs', votes: { $sum: 1 } } },
  ]).toArray()
  return new Map(rows.map((row) => [String(row._id), Number(row.votes)]))
}

const appearanceChoices: Record<string, string[]> = {
  cardStyle: ['card', 'plain'],
  width: ['full', 'compact'],
  borderWidth: ['none', 'thin', 'medium'],
  radius: ['none', 'small', 'medium', 'large'],
  buttonRadius: ['inherit', 'rounded', 'pill', 'square'],
  spacing: ['compact', 'normal', 'relaxed'],
}
const appearanceColors = [
  'backgroundColor', 'borderColor', 'titleColor', 'textColor',
  'optionBackgroundColor', 'optionBorderColor', 'selectedColor',
  'buttonColor', 'buttonTextColor', 'resultBarColor',
]
const mergeAppearance = (defaults: unknown, overrides: unknown) => {
  const base = defaults && typeof defaults === 'object' ? defaults as Record<string, unknown> : {}
  const custom = overrides && typeof overrides === 'object' ? overrides as Record<string, unknown> : {}
  const merged: Record<string, string> = {}
  for (const [key, choices] of Object.entries(appearanceChoices)) {
    const value = custom[key] || base[key]
    if (typeof value === 'string' && choices.includes(value)) merged[key] = value
  }
  for (const key of appearanceColors) {
    const value = custom[key] || base[key]
    if (typeof value === 'string' && /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(value)) merged[key] = value
  }
  return merged
}

const getAllowedOrigins = () => new Set([
  DEFAULT_PUBLIC_SITE_ORIGIN,
  ...(process.env.POLL_ALLOWED_ORIGINS || '').split(',').map((origin) => origin.trim()).filter(Boolean),
])

const validOrigin = (request: NextRequest) => {
  const origin = request.headers.get('origin')
  return Boolean(origin && getAllowedOrigins().has(origin))
}

export async function GET(request: NextRequest, context: { params: Promise<{ pollID: string }> }) {
  const { pollID } = await context.params
  const poll = await loadPoll(pollID)
  if (!poll || poll.status === 'draft') {
    return NextResponse.json({ error: 'Опрос не найден.' }, { status: 404 })
  }

  try {
    const { payload, collection } = await getVotesCollection()
    const settings = await payload.findGlobal({ slug: 'poll-settings', depth: 0, overrideAccess: true })
    const voterHash = readVoterCookie(request.cookies.get(COOKIE_NAME)?.value)
    const existingVote = voterHash
      ? await collection.findOne({ pollID: String(poll.id), voterHash })
      : null
    const counts = await getResults(collection, String(poll.id))
    const totalVotes = await collection.countDocuments({ pollID: String(poll.id) })
    const closed = hasEnded(poll)
    const hasVoted = Boolean(existingVote)
    const visibility = poll.resultsVisibility || 'afterVote'
    const showResults =
      visibility === 'always' ||
      (visibility === 'afterVote' && hasVoted) ||
      (visibility === 'afterClose' && closed)
    const options = getOptions(poll).map((option) => ({
      ...option,
      votes: showResults ? counts.get(option.id) || 0 : 0,
    }))
    const canVote = isOpen(poll) && (!hasVoted || poll.allowVoteChange === true)

    const response = NextResponse.json({
      id: String(poll.id),
      question: poll.question,
      options,
      selectionMode: poll.selectionMode || 'single',
      allowVoteChange: poll.allowVoteChange === true,
      status: isOpen(poll) ? 'open' : 'closed',
      canVote,
      hasVoted,
      showResults,
      totalVotes: showResults ? totalVotes : 0,
      appearance: mergeAppearance(settings.appearance, poll.appearance),
      message: isOpen(poll) ? '' : hasStarted(poll) ? 'Голосование закрыто.' : 'Голосование ещё не началось.',
    }, { headers: { 'Cache-Control': 'no-store, private' } })
    if (!voterHash && getSecret()) {
      response.cookies.set(COOKIE_NAME, createVoterCookie(), {
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        path: '/',
        maxAge: COOKIE_MAX_AGE,
      })
    }
    return response
  } catch {
    return NextResponse.json({ error: 'Не удалось загрузить результаты опроса.' }, { status: 503 })
  }
}

export async function POST(request: NextRequest, context: { params: Promise<{ pollID: string }> }) {
  if (!validOrigin(request)) {
    console.warn('[public-polls] Rejected Origin', {
      origin: request.headers.get('origin'),
      allowedOrigins: Array.from(getAllowedOrigins()),
    })
    return NextResponse.json({ error: 'Недопустимый источник запроса.' }, { status: 403 })
  }

  const { pollID } = await context.params
  const voterHash = readVoterCookie(request.cookies.get(COOKIE_NAME)?.value)
  if (!voterHash) {
    return NextResponse.json({ error: 'Не удалось подтвердить сессию голосования. Обновите страницу.' }, { status: 403 })
  }

  let input: unknown
  try {
    input = await request.json()
  } catch {
    return NextResponse.json({ error: 'Некорректный запрос.' }, { status: 400 })
  }
  if (!input || typeof input !== 'object' || !('optionIDs' in input) || !Array.isArray(input.optionIDs)) {
    return NextResponse.json({ error: 'Выберите вариант ответа.' }, { status: 400 })
  }

  const poll = await loadPoll(pollID)
  if (!poll || !isOpen(poll)) {
    return NextResponse.json({ error: 'Голосование закрыто или ещё не началось.' }, { status: 409 })
  }

  const options = getOptions(poll)
  const optionIDs = [...new Set((input.optionIDs as unknown[]).filter((value): value is string => typeof value === 'string'))]
  if (
    optionIDs.length < 1 ||
    optionIDs.length > options.length ||
    (poll.selectionMode !== 'multiple' && optionIDs.length !== 1) ||
    optionIDs.some((id) => !options.some((option) => option.id === id))
  ) {
    return NextResponse.json({ error: 'Выбранные варианты ответа некорректны.' }, { status: 400 })
  }

  try {
    const { collection } = await getVotesCollection()
    const pollKey = String(poll.id)
    const existing = await collection.findOne({ pollID: pollKey, voterHash })
    const now = new Date()

    if (existing && poll.allowVoteChange !== true) {
      return NextResponse.json({ error: 'Вы уже голосовали в этом опросе.' }, { status: 409 })
    }

    if (existing) {
      await collection.updateOne(
        { _id: existing._id, pollID: pollKey, voterHash },
        { $set: { optionIDs, updatedAt: now } },
      )
    } else {
      await collection.insertOne({
        pollID: pollKey,
        voterHash,
        optionIDs,
        createdAt: now,
        updatedAt: now,
      })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
      return NextResponse.json({ error: 'Вы уже голосовали в этом опросе.' }, { status: 409 })
    }
    return NextResponse.json({ error: 'Не удалось сохранить голос. Попробуйте позже.' }, { status: 503 })
  }
}
