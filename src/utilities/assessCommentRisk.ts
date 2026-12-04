export type CommentModerationDecision = {
  status: 'published' | 'pending' | 'rejected'
  score: number
  reason: string
}

const suspiciousPhrases = /(?:заработ(?:ай|ка)|казино|ставк[ыи]|гарантированн(?:ый|ого) доход|купить подписчик(?:ов|и)|seo services|viagra|crypto investment)/i

export function assessCommentRisk(
  authorName: string,
  body: string,
  isRecentDuplicate: boolean,
): CommentModerationDecision {
  let score = 0
  const reasons: string[] = []
  const text = `${authorName} ${body}`
  const letters = body.match(/[\p{L}]/gu) ?? []
  const uppercase = body.match(/[\p{Lu}]/gu) ?? []

  if (suspiciousPhrases.test(text)) {
    score += 4
    reasons.push('подозрительная рекламная фраза')
  }

  if (letters.length >= 20 && uppercase.length / letters.length > 0.65) {
    score += 2
    reasons.push('избыточный CAPS')
  }

  if (/(.)\1{5,}/u.test(body)) {
    score += 2
    reasons.push('повторяющиеся символы')
  }

  if (/(?<![\p{L}\p{N}])([\p{L}\p{N}]{2,})(?:\s+\1){2,}(?![\p{L}\p{N}])/iu.test(body)) {
    score += 2
    reasons.push('повторяющиеся слова')
  }

  if (isRecentDuplicate) {
    score += 4
    reasons.push('повтор недавнего комментария')
  }

  return {
    score,
    status: score >= 6 ? 'rejected' : score >= 3 ? 'pending' : 'published',
    reason: reasons.length ? reasons.join('; ') : 'автоматическая проверка пройдена',
  }
}
