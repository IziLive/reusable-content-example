'use client'

import React, { useEffect, useState } from 'react'

type Question = { id: string; prompt: any; answerMode: 'single' | 'multiple'; options: { id: string; label: string }[]; points: number }
type QuizData = { id: string; title: string; description: string; settings: { allowBack: boolean; feedbackMode: string; timeLimitMinutes: number | null }; questions: Question[]; activeAttempt?: { answers: Record<string, string[]> } | null }
type Result = { score: number; maxPoints: number; percent: number; passed: boolean; review: { questionID: string; selected: string[]; correct?: string[]; isCorrect: boolean; explanation?: any }[] }

const RichText: React.FC<{ value: any }> = ({ value }) => {
  const render = (node: any, key: number): React.ReactNode => {
    if (!node) return null
    if (Array.isArray(node)) return node.map((item, i) => render(item, i))
    if (node.type === 'text') return <React.Fragment key={key}>{node.text}</React.Fragment>
    if (node.type === 'linebreak') return <br key={key} />
    if (node.children) {
      const children = render(node.children, key)
      if (node.type === 'paragraph') return <p key={key} className="mb-3">{children}</p>
      if (node.type === 'heading') return <h3 key={key} className="mb-3 text-lg font-semibold">{children}</h3>
      if (node.type === 'list') return <ul key={key} className="mb-3 list-disc pl-6">{children}</ul>
      if (node.type === 'listitem') return <li key={key}>{children}</li>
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
    try {
      await call({ action: 'start' })
      setAnswers({})
      await load()
    } catch (e) { setError(e instanceof Error ? e.message : 'Не удалось начать тест.') }
    finally { setBusy(false) }
  }
  const change = (question: Question, optionID: string) => {
    setAnswers((current) => {
      const selected = current[question.id] || []
      const next = question.answerMode === 'single' ? [optionID] : selected.includes(optionID) ? selected.filter((id) => id !== optionID) : [...selected, optionID]
      return { ...current, [question.id]: next }
    })
  }
  const save = async () => {
    setBusy(true); setError('')
    try { await call({ action: 'save', answers }) }
    catch (e) { setError(e instanceof Error ? e.message : 'Не удалось сохранить ответы.') }
    finally { setBusy(false) }
  }
  const submit = async () => {
    setBusy(true); setError('')
    try { await call({ action: 'save', answers }); const data = await call({ action: 'submit' }); setResult(data) }
    catch (e) { setError(e instanceof Error ? e.message : 'Не удалось завершить тест.') }
    finally { setBusy(false) }
  }
  if (loading) return <div className="rounded-lg border border-border bg-card p-5 text-foreground">Загрузка теста…</div>
  if (!quiz) return <p role="alert" className="text-destructive">{error || 'Тест недоступен.'}</p>
  if (result) return <div className="rounded-lg border border-border bg-card p-5 text-foreground">
    <h2 className="mb-3 text-xl font-semibold">Результат: {result.percent}%</h2>
    <p>{result.passed ? 'Тест пройден!' : 'Тест не пройден.'} Баллы: {result.score} из {result.maxPoints}.</p>
    {result.review.map((item) => <div key={item.questionID} className="mt-4 border-t border-border pt-3">
      <p>{item.isCorrect ? 'Правильно' : 'Неправильно'}</p>
      {item.correct?.length ? <p className="text-sm text-muted-foreground">Правильные варианты: {item.correct.join(', ')}</p> : null}
      {item.explanation ? <RichText value={item.explanation} /> : null}
    </div>)}
  </div>
  return <div className="w-full rounded-lg border border-border bg-card p-5 text-foreground" style={{ borderRadius: '0.4rem' }}>
    <h2 className="mb-2 text-xl font-semibold">{quiz.title}</h2>
    {quiz.description ? <p className="mb-4 text-muted-foreground">{quiz.description}</p> : null}
    {!quiz.activeAttempt ? <button type="button" onClick={start} disabled={busy} className="rounded-md bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50">{busy ? 'Подготовка…' : 'Начать тест'}</button> : <>
      {quiz.questions.map((question, index) => <fieldset key={question.id} className="mb-5">
        <legend className="mb-3 font-medium">{index + 1}. <RichText value={question.prompt} /></legend>
        <div className="grid gap-2">{question.options.map((option) => <label key={option.id} className="flex items-start gap-2 rounded border border-border bg-background p-3">
          <input type={question.answerMode === 'single' ? 'radio' : 'checkbox'} name={'q-' + question.id} checked={(answers[question.id] || []).includes(option.id)} onChange={() => change(question, option.id)} disabled={busy} className="mt-1 accent-primary" />
          <span>{option.label}</span>
        </label>)}</div>
      </fieldset>)}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={save} disabled={busy} className="rounded-md border border-border px-4 py-2">Сохранить ответы</button>
        <button type="button" onClick={submit} disabled={busy} className="rounded-md bg-primary px-4 py-2 text-primary-foreground">{busy ? 'Проверка…' : 'Завершить тест'}</button>
      </div>
    </>}
    {error ? <p role="alert" className="mt-3 text-sm text-destructive">{error}</p> : null}
  </div>
}
