'use client'

type ModerationReasonCellProps = {
  cellData?: unknown
}

export default function ModerationReasonCell({ cellData }: ModerationReasonCellProps) {
  return <span>{cellData == null || cellData === '' ? 'Нет решения' : String(cellData)}</span>
}
