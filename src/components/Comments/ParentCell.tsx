'use client'

type ParentCellProps = {
  cellData?: unknown
}

export default function ParentCell({ cellData }: ParentCellProps) {
  if (cellData == null || cellData === '') {
    return <span>Нет ответа</span>
  }

  if (typeof cellData === 'object') {
    const value = cellData as { authorName?: unknown; id?: unknown }
    return <span>{String(value.authorName ?? value.id ?? 'Связанный комментарий')}</span>
  }

  return <span>{String(cellData)}</span>
}
