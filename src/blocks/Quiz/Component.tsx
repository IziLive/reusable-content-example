import React from 'react'
import { QuizClient } from './QuizClient'

interface QuizBlockProps {
  quiz?: string | number | { id?: string | number } | null
  disableInnerContainer?: boolean
}

export const QuizBlock: React.FC<QuizBlockProps> = ({ quiz, disableInnerContainer = false }) => {
  const quizID = typeof quiz === 'object' && quiz ? quiz.id : quiz
  if (quizID == null) return null
  return (
    <section className={disableInnerContainer ? 'quiz-section' : 'container quiz-section'}>
      <QuizClient quizID={String(quizID)} />
    </section>
  )
}
