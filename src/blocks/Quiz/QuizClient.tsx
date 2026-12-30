'use client'

import React, { useEffect, useState } from 'react'

type Question = { id: string; prompt: any; image?: { url?: string; alt?: string } | string | null; answerMode: 'single' | 'multiple'; options: { id: string; label: string }[]; points: number }
type QuizData = { id: string; title: string; description: string; settings: { allowBack: boolean; feedbackMode: string; timeLimitMinutes: number | null }; questions: Question[]; activeAttempt?: { answers: Record<string, string[]> } | null }
type Result = { score: number; maxPoints: number; percent: number; passed: boolean; review: { questionID: string; selected: string[]; correct?: string[]; isCorrect: boolean; points: number; explanation?: any }[] }

function formatPoints(value: number): string {
  const number = Math.abs(Math.trunc(value))
  const lastTwo = number % 100
  const lastOne = number % 10

  if (lastTwo >= 11 && lastTwo <= 14) return 'баллов'
  if (lastOne === 1) return 'балл'
  if (lastOne >= 2 && lastOne <= 4) return 'балла'
  return 'баллов'
}
const RichText: React.FC<{ value: any }> = ({ value }) => {
  const render = (node: any, key: number): React.ReactNode => {
    if (!node) return null
    if (Array.isArray(node)) return node.map((item, i) => render(item, i))
    if (node.type === 'text') return <React.Fragment key={key}>{node.text}</React.Fragment>
    if (node.type === 'linebreak') return <br key={key} />

    if (node.type === 'relationship') {
      const document = node.value && typeof node.value === 'object' ? node.value : null
      if (!document) return null
      const title = typeof document.title === 'string' ? document.title : typeof document.name === 'string' ? document.name : 'Связанный материал'
      const slug = typeof document.slug === 'string' ? document.slug : ''
      const href = node.relationTo === 'pages' && slug ? `/${slug}` : node.relationTo === 'categories' && slug ? `/category/${slug}` : null
      const listing = document.listing && typeof document.listing === 'object' ? document.listing : {}
      const cardImage = listing.cardImage && typeof listing.cardImage === 'object' ? listing.cardImage : null
      const imageURL = typeof cardImage?.url === 'string' ? cardImage.url : ''
      const excerpt = typeof listing.excerpt === 'string' ? listing.excerpt : typeof document.description === 'string' ? document.description : ''
      const card = <span className="flex items-center gap-3">
        {imageURL ? <img src={imageURL} alt={typeof cardImage?.alt === 'string' ? cardImage.alt : title} loading="lazy" className="h-16 w-24 shrink-0 rounded object-cover" /> : null}
        <span className="min-w-0"><strong className="block">{title}</strong>{excerpt ? <span className="mt-1 block text-sm text-muted-foreground">{excerpt}</span> : null}</span>
      </span>
      return <div key={key} className="my-3 rounded-lg border border-border p-3">
        {href ? <a href={href} className="block underline-offset-4 hover:underline">{card}</a> : card}
      </div>
    }

    if (node.type === 'upload') {
      const media = node.value && typeof node.value === 'object' ? node.value : null
      if (!media || typeof media.url !== 'string') return null
      const mimeType = typeof media.mimeType === 'string' ? media.mimeType : ''
      const filename = typeof media.filename === 'string' ? media.filename : 'Скачать файл'
      const alt = typeof node.fields?.alt === 'string' ? node.fields.alt : typeof media.alt === 'string' ? media.alt : ''
      if (mimeType.startsWith('image/')) {
        return <figure key={key} className="my-3"><img src={media.url} alt={alt} loading="lazy" className="max-h-96 max-w-full rounded object-contain" /></figure>
      }
      if (mimeType.startsWith('audio/')) return <div key={key} className="my-3"><audio controls preload="none" src={media.url} className="w-full" /></div>
      if (mimeType.startsWith('video/')) return <div key={key} className="my-3"><video controls preload="metadata" src={media.url} className="max-h-96 max-w-full rounded" /></div>
      return <a key={key} href={media.url} download={filename} className="my-2 inline-flex underline">{filename}</a>
    }

    if (node.children) {
      const children = render(node.children, key)
      if (node.type === 'paragraph') return <div key={key} className="mb-3">{children}</div>
      if (node.type === 'heading') return <h3 key={key} className="mb-3 text-lg font-semibold">{children}</h3>
      if (node.type === 'list') return <ul key={key} className="mb-3 list-disc pl-6">{children}</ul>
      if (node.type === 'listitem') return <li key={key}>{children}</li>
      if (node.type === 'link') return <a key={key} href={node.fields?.url} className="underline">{children}</a>
      return <React.Fragment key={key}>{children}</React.Fragment>
    }
    return null
  }
  return <div>{render(value?.root?.children || [], 0)}</div>
}

export const QuizClient: React.FC<{ quizID: string }> = ({ quizID }) => {
  const [quiz, setQuiz] = useState<QuizData | null>(null)
  const [answers, setAnswers] = useState<Record<string, string[]>>({})
  const [result, setResult] = useState<Result | null>(null)
  const [current, setCurrent] = useState(0)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const call = async (body: Record<string, unknown>) => {
    const response = await fetch('/api/public-quizzes/' + encodeURIComponent(quizID), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Не удалось выполнить действие.')
    return data
  }
  const load = async () => {
    try {
      const response = await fetch('/api/public-quizzes/' + encodeURIComponent(quizID), { cache: 'no-store' })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Тест недоступен.')
      setQuiz(data)
      if (data.activeAttempt?.answers) setAnswers(data.activeAttempt.answers)
    } catch (e) { setError(e instanceof Error ? e.message : 'Ошибка загрузки теста.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [quizID])
  const start = async () => {
    setBusy(true); setError('')
    try { await call({ action: 'start' }); setAnswers({}); setCurrent(0); await load() }
    catch (e) { setError(e instanceof Error ? e.message : 'Не удалось начать тест.') }
    finally { setBusy(false) }
  }
  const change = (question: Question, optionID: string) => {
    setAnswers((currentAnswers) => {
      const selected = currentAnswers[question.id] || []
      const next = question.answerMode === 'single' ? [optionID] : selected.includes(optionID) ? selected.filter((id) => id !== optionID) : [...selected, optionID]
      return { ...currentAnswers, [question.id]: next }
    })
  }
  const save = async () => { await call({ action: 'save', answers }) }
  const next = async () => {
    setBusy(true); setError('')
    try { await save(); setCurrent((value) => Math.min(value + 1, (quiz?.questions.length || 1) - 1)) }
    catch (e) { setError(e instanceof Error ? e.message : 'Не удалось сохранить ответ.') }
    finally { setBusy(false) }
  }
  const previous = () => setCurrent((value) => Math.max(0, value - 1))
  const submit = async () => {
    setBusy(true); setError('')
    try { await save(); const data = await call({ action: 'submit' }); setResult(data) }
    catch (e) { setError(e instanceof Error ? e.message : 'Не удалось завершить тест.') }
    finally { setBusy(false) }
  }
  if (loading) return <div className="rounded-lg border border-border bg-card p-5 text-foreground">Загрузка теста…</div>
  if (!quiz) return <p role="alert" className="text-destructive">{error || 'Тест недоступен.'}</p>
  if (result) return <div className="rounded-lg border border-border bg-card p-5 text-foreground" style={{ borderRadius: '0.4rem' }}>
    <h2 className="mb-3 text-xl font-semibold">Результат: {result.percent}%</h2>
    <p>{result.passed ? 'Тест пройден!' : 'Тест не пройден.'} Баллы: {result.score} из {result.maxPoints}.</p>
    {result.review.map((item, index) => {
      const question = quiz.questions.find((q) => q.id === item.questionID)
      return <div key={item.questionID} className="mt-4 border-t border-border pt-3">
        <div className="mb-2 font-medium"><span>{index + 1}. </span>{question ? <RichText value={question.prompt} /> : 'Вопрос'}</div>
        <p>{item.isCorrect ? 'Правильно' : 'Неправильно'} — {item.points} {formatPoints(item.points)}</p>
        {item.correct?.length ? <p className="text-sm text-muted-foreground">{item.correct.length === 1 ? 'Правильный ответ: ' : 'Правильные ответы: '}{item.correct.map((id) => question?.options.find((o) => o.id === id)?.label || id).join(', ')}</p> : null}
        {item.explanation ? <div className="mt-2"><RichText value={item.explanation} /></div> : null}
      </div>
    })}
  </div>
  return <div className="w-full rounded-lg border border-border bg-card p-5 text-foreground" style={{ borderRadius: '0.4rem' }}>
    <h2 className="mb-2 text-xl font-semibold">{quiz.title}</h2>
    {quiz.description ? <p className="quiz-description mb-4 text-muted-foreground">{quiz.description}</p> : null}
    {!quiz.activeAttempt ? <button type="button" onClick={start} disabled={busy} className="rounded-md bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50">{busy ? 'Подготовка…' : 'Начать тест'}</button> : <>
      {quiz.questions.length ? <>
        <div className="mb-4">
          <div className="mb-1 flex justify-between text-sm text-muted-foreground"><span>Вопрос {current + 1} из {quiz.questions.length}</span><span>{Math.round((current + 1) / quiz.questions.length * 100)}%</span></div>
          <div className="h-2 overflow-hidden rounded bg-muted"><div className="h-full bg-primary" style={{ width: ((current + 1) / quiz.questions.length * 100) + '%' }} /></div>
        </div>
        {(() => {
          const question = quiz.questions[current]
          if (!question) return null
          const image = typeof question.image === 'object' && question.image ? question.image.url : null
          return <fieldset className="mb-5">
            <div className="mb-3 font-medium"><RichText value={question.prompt} /></div>
            {image ? <img src={image} alt="" className="mb-4 max-h-80 rounded object-contain" /> : null}
            <div className="grid gap-2">{question.options.map((option) => <label key={option.id} className="flex items-start gap-2 rounded border border-border bg-background p-3">
              <input type={question.answerMode === 'single' ? 'radio' : 'checkbox'} name={'q-' + question.id} checked={(answers[question.id] || []).includes(option.id)} onChange={() => change(question, option.id)} disabled={busy} className="mt-1 accent-primary" />
              <span>{option.label}</span>
            </label>)}</div>
          </fieldset>
        })()}
        <div className="flex flex-wrap gap-2">
          {quiz.settings.allowBack && current > 0 ? <button type="button" onClick={previous} disabled={busy} className="rounded-md border border-border px-4 py-2">Назад</button> : null}
          {current < quiz.questions.length - 1 ? <button type="button" onClick={next} disabled={busy} className="rounded-md bg-primary px-4 py-2 text-primary-foreground">{busy ? 'Сохранение…' : 'Следующий вопрос'}</button> : <button type="button" onClick={submit} disabled={busy} className="rounded-md bg-primary px-4 py-2 text-primary-foreground">{busy ? 'Проверка…' : 'Завершить тест'}</button>}
        </div>
      </> : <p>В тесте пока нет вопросов.</p>}
    </>}
    {quiz.settings.timeLimitMinutes ? <p className="mt-3 text-sm text-muted-foreground">На прохождение отведено {quiz.settings.timeLimitMinutes} мин.</p> : null}
    {error ? <p role="alert" className="mt-3 text-sm text-destructive">{error}</p> : null}
  </div>
}
