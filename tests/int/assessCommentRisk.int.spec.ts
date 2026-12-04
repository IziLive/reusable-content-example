import { describe, expect, it } from 'vitest'
import { assessCommentRisk } from '@/utilities/assessCommentRisk'

describe('Comment risk assessment', () => {
  it('publishes ordinary comments immediately', () => {
    expect(assessCommentRisk('Иван', 'Спасибо за полезную статью!', false)).toMatchObject({
      status: 'published',
      score: 0,
    })
  })

  it('sends comments with suspicious advertising phrases to moderation', () => {
    expect(assessCommentRisk('Гость', 'Гарантированный доход для каждого', false)).toMatchObject({
      status: 'pending',
      score: 4,
    })
  })

  it('rejects comments with multiple strong spam signals', () => {
    expect(assessCommentRisk('Гость', 'ГАРАНТИРОВАННЫЙ ДОХОД ДЛЯ КАЖДОГО ПРЯМО СЕЙЧАС', false)).toMatchObject({
      status: 'rejected',
      score: 6,
    })
  })

  it('sends repeated recent messages to moderation', () => {
    expect(assessCommentRisk('Иван', 'Повторяю сообщение', true)).toMatchObject({
      status: 'pending',
      score: 4,
    })
  })

  it('detects repeated Cyrillic words', () => {
    expect(assessCommentRisk('Гость', 'купить купить купить', false)).toMatchObject({
      status: 'pending',
      score: 2,
    })
  })
})
