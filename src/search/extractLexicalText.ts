import { convertLexicalToPlaintext } from '@payloadcms/richtext-lexical/plaintext'

export function extractLexicalText(value: unknown): string {
  if (typeof value === 'string') {
    return value
  }

  if (!value || typeof value !== 'object') {
    return ''
  }

  const root = (value as { root?: { children?: unknown[] } }).root

  if (!root || !Array.isArray(root.children) || root.children.length === 0) {
    return ''
  }

  return convertLexicalToPlaintext({
    data: value as Parameters<typeof convertLexicalToPlaintext>[0]['data'],
  })
}