'use client'

type ParentCellProps = {
  cellData?: unknown
}

export default function ParentCell({ cellData }: ParentCellProps) {
  if (cellData == null || cellData === '') {
    return <span>Нет ответа</span>
  }

  if (typeof cellData === 'object') {
    const value = cellData as { authorName?: unknown }
    if (typeof value.authorName === 'string' && value.authorName.trim()) {
      return <span>{value.authorName}</span>
    }
  }

  // Payload returns relationship IDs when the relationship is not populated.
  // Never expose the raw database ID in the admin list.
  return <span>Ответ на комментарий</span>
}
