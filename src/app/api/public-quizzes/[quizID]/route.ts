import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import configPromise from '@payload-config'
import { getPayload } from 'payload'

const SITE_ORIGIN = 'https://payload.nonventra.space'
const ATTEMPTS = 'quiz_attempts'
type Option = { id?: string; label?: string; isCorrect?: boolean }
type Question = { id?: string; prompt?: unknown; answerMode?: 'single' | 'multiple'; options?: Option[]; explanation?: unknown; points?: number; image?: unknown }
type Quiz = {
  id: string | number; title: string; description?: string; status?: string; questions?: Question[]
  settings?: { passPercent?: number; timeLimitMinutes?: number; attemptLimit?: number; shuffleQuestions?: boolean; shuffleOptions?: boolean; allowBack?: boolean; feedbackMode?: 'immediate' | 'end' | 'never'; allowRetake?: boolean }
}
const suffix = (id: string) => createHash('sha256').update(id).digest('hex').slice(0, 12)
const attemptCookie = (id: string) => 'quiz_attempt_' + suffix(id)
const participantCookie = (id: string) => 'quiz_participant_' + suffix(id)
const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex')
const sign = (token: string) => createHmac('sha256', process.env.PAYLOAD_SECRET || '').update(token).digest('hex')
const getAttemptCollection = async () => {
  const payload = await getPayload({ config: configPromise })
  const db = payload.db.connection.db
  if (!db) throw new Error('Database unavailable')
  const collection = db.collection(ATTEMPTS)
  await Promise.all([collection.createIndex({ quizID: 1, participantHash: 1, createdAt: -1 }), collection.createIndex({ attemptID: 1 }, { unique: true })])
  return { payload, collection }
}
const loadQuiz = async (id: string) => {
  const payload = await getPayload({ config: configPromise })
  return payload.findByID({ collection: 'quizzes', id, depth: 1, overrideAccess: true }).catch(() => null) as Promise<Quiz | null>
}
const validOrigin = (request: NextRequest) => {
  const origin = request.headers.get('origin')
  if (!origin) return false
  try {
    const allowed = new Set([SITE_ORIGIN, ...(process.env.QUIZ_ALLOWED_ORIGINS || '').split(',').map((v) => { try { return new URL(v.trim()).origin } catch { return '' } }).filter(Boolean)])
    return allowed.has(new URL(origin).origin)
  } catch { return false }
}
const shuffle = <T,>(items: T[]) => {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomBytes(4).readUInt32BE(0) % (i + 1)
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
const readAttempt = async (request: NextRequest, quizID: string) => {
  const cookie = request.cookies.get(attemptCookie(quizID))?.value || ''
  const [attemptID, token, supplied] = cookie.split('.')
  if (!attemptID || !token || !supplied) return null
  const expected = sign(token), a = Uint8Array.from(Buffer.from(supplied)), b = Uint8Array.from(Buffer.from(expected))
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  const { collection } = await getAttemptCollection()
  return collection.findOne({ attemptID, quizID, capabilityHash: tokenHash(token), status: 'in_progress' })
}
const publicQuestion = (q: any) => ({ id: String(q.questionID || q.id), prompt: q.prompt, image: q.image, answerMode: q.answerMode || 'single', options: (q.options || []).map((o: any) => ({ id: String(o.id), label: o.label })), points: q.points || 1 })
export async function GET(request: NextRequest, context: { params: Promise<{ quizID: string }> }) {
  const { quizID } = await context.params
  const quiz = await loadQuiz(quizID)
  if (!quiz || quiz.status !== 'published') return NextResponse.json({ error: 'Тест не найден.' }, { status: 404 })
  const settings = quiz.settings || {}
  const active = await readAttempt(request, quizID).catch(() => null)
  const activeSettings = active?.settings || settings
  return NextResponse.json({
    id: String(quiz.id), title: quiz.title, description: quiz.description || '',
    settings: { allowBack: activeSettings.allowBack !== false, feedbackMode: activeSettings.feedbackMode || 'end', timeLimitMinutes: activeSettings.timeLimitMinutes || null },
    questions: active ? (active.snapshot || []).map(publicQuestion) : [],
    activeAttempt: active ? { attemptID: active.attemptID, startedAt: active.startedAt, answers: active.answers || {} } : null,
  }, { headers: { 'Cache-Control': 'no-store, private' } })
}
export async function POST(request: NextRequest, context: { params: Promise<{ quizID: string }> }) {
  if (!validOrigin(request)) return NextResponse.json({ error: 'Недопустимый источник запроса.' }, { status: 403 })
  const contentLength = Number(request.headers.get('content-length') || 0)
  if (contentLength > 32 * 1024) return NextResponse.json({ error: 'Слишком большой запрос.' }, { status: 413 })
  const { quizID } = await context.params
  const quiz = await loadQuiz(quizID)
  if (!quiz || quiz.status !== 'published') return NextResponse.json({ error: 'Тест недоступен.' }, { status: 404 })
  const settings = quiz.settings || {}
  const questions = (quiz.questions || []).filter((q) => q.id && q.prompt)
  const { collection } = await getAttemptCollection()
  const existing = await readAttempt(request, quizID)
  let input: Record<string, unknown>
  try { const value = await request.json(); if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(); input = value as Record<string, unknown> }
  catch { return NextResponse.json({ error: 'Некорректный запрос.' }, { status: 400 }) }

  if (input.action === 'start') {
    if (existing) return NextResponse.json({ error: 'У вас уже есть незавершённая попытка.' }, { status: 409 })
    let participantToken = request.cookies.get(participantCookie(quizID))?.value || ''
    if (!/^[A-Za-z0-9_-]{40,60}$/.test(participantToken)) participantToken = randomBytes(32).toString('base64url')
    const participantHash = tokenHash(participantToken)
    const previousCount = await collection.countDocuments({ quizID, participantHash })
    const activeCount = await collection.countDocuments({ quizID, participantHash, status: 'in_progress' })
    if (activeCount > 0) return NextResponse.json({ error: 'У вас уже есть незавершённая попытка. Откройте её в этом браузере или дождитесь окончания.' }, { status: 409 })
    if (settings.attemptLimit && previousCount >= settings.attemptLimit) return NextResponse.json({ error: 'Достигнут лимит попыток.' }, { status: 409 })
    if (settings.allowRetake === false && previousCount > 0) return NextResponse.json({ error: 'Повторное прохождение запрещено.' }, { status: 409 })
    const ordered = settings.shuffleQuestions ? shuffle(questions) : questions
    const attemptID = randomBytes(18).toString('hex')
    const snapshot = ordered.map((q) => ({
      questionID: String(q.id), answerMode: q.answerMode || 'single', points: q.points || 1, prompt: q.prompt, explanation: q.explanation, image: q.image,
      options: (settings.shuffleOptions ? shuffle(q.options || []) : (q.options || [])).map((o) => ({ id: String(o.id), label: o.label, correct: o.isCorrect === true })),
    }))
    const now = new Date()
    await collection.insertOne({ attemptID, quizID, participantHash, status: 'in_progress', startedAt: now, createdAt: now, answers: {}, snapshot, settings: { ...settings }, maxPoints: snapshot.reduce((n, q) => n + q.points, 0) })
    const response = NextResponse.json({ success: true })
    response.cookies.set(participantCookie(quizID), participantToken, { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 365 })
    const attemptToken = randomBytes(32).toString('base64url')
    // Bind the attempt capability to the anonymous participant and store only its hash.
    await collection.updateOne({ attemptID }, { $set: { capabilityHash: tokenHash(attemptToken) } })
    response.cookies.set(attemptCookie(quizID), attemptID + '.' + attemptToken + '.' + sign(attemptToken), { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 12 })
    return response
  }
  if (!existing) return NextResponse.json({ error: 'Попытка не найдена. Начните тест заново.' }, { status: 409 })
  const activeSettings = existing.settings || settings
  const deadline = activeSettings.timeLimitMinutes ? new Date(existing.startedAt).getTime() + activeSettings.timeLimitMinutes * 60000 : null
  if (deadline && Date.now() > deadline) {
    await collection.updateOne({ _id: existing._id, status: 'in_progress' }, { $set: { status: 'expired', submittedAt: new Date() } })
    return NextResponse.json({ error: 'Время прохождения истекло.' }, { status: 409 })
  }
  if (input.action === 'save') {
    if (!input.answers || typeof input.answers !== 'object' || Array.isArray(input.answers)) return NextResponse.json({ error: 'Ответы не распознаны.' }, { status: 400 })
    const answers: Record<string, string[]> = {}
    const allowed = new Map((existing.snapshot || []).map((q: any) => [q.questionID, q]))
    for (const [questionID, raw] of Object.entries(input.answers as Record<string, unknown>)) {
      if (!allowed.has(questionID) || !Array.isArray(raw) || raw.length > 30 || raw.some((v) => typeof v !== 'string')) return NextResponse.json({ error: 'Некорректный ответ.' }, { status: 400 })
      const question = allowed.get(questionID) as any
      const ids = [...new Set(raw as string[])]
      if ((question.answerMode === 'single' && ids.length > 1) || ids.some((id) => !question.options.some((o: any) => o.id === id))) return NextResponse.json({ error: 'Выбранный вариант не принадлежит вопросу.' }, { status: 400 })
      answers[questionID] = ids
    }
    const saved = await collection.updateOne({ _id: existing._id, status: 'in_progress' }, { $set: { answers, updatedAt: new Date() } })
    if (!saved.matchedCount) return NextResponse.json({ error: 'Не удалось сохранить ответы.' }, { status: 409 })
    return NextResponse.json({ success: true })
  }
  if (input.action === 'submit') {
    const answers = (existing.answers || {}) as Record<string, string[]>
    let score = 0
    const review = (existing.snapshot || []).map((q: any) => {
      const selected = [...new Set(answers[q.questionID] || [])].sort()
      const correct = q.options.filter((o: any) => o.correct).map((o: any) => o.id).sort()
      const isCorrect = selected.length === correct.length && selected.every((id, i) => id === correct[i])
      if (isCorrect) score += q.points
      return { questionID: q.questionID, selected, correct, isCorrect, points: isCorrect ? q.points : 0, explanation: q.explanation }
    })
    const maxPoints = Number(existing.maxPoints || 0)
    const percent = maxPoints ? Math.round(score / maxPoints * 100) : 0
    const passed = percent >= Number(activeSettings.passPercent || 70)
    const now = new Date()
    const result = await collection.updateOne({ _id: existing._id, status: 'in_progress' }, { $set: { status: 'completed', submittedAt: now, score, maxPoints, percent, passed, review } })
    if (!result.modifiedCount) return NextResponse.json({ error: 'Попытка уже завершена.' }, { status: 409 })
    const feedbackMode = activeSettings.feedbackMode || 'end'
    return NextResponse.json({
      success: true, score, maxPoints, percent, passed,
      review: feedbackMode === 'never' ? [] : review.map((item: { correct: string[]; explanation: unknown }) => ({ ...item, correct: feedbackMode === 'end' ? item.correct : undefined, explanation: feedbackMode === 'end' ? item.explanation : undefined })),
    })
  }
  return NextResponse.json({ error: 'Неизвестное действие.' }, { status: 400 })
}
