import type { ContentBlock } from '@/payload-types'

export interface ResolvedContentProtection {
  textMode: 'allow' | 'block' | 'append-source'
  disableTextSelection: boolean
  blockContextMenu: boolean
  protectImages: boolean
  preventImageDrag: boolean
  blockImageContextMenu: boolean
  sourceLinkLabel: string
  sourceUrl: string
}

export const noProtection: ResolvedContentProtection = {
  textMode: 'allow',
  disableTextSelection: false,
  blockContextMenu: false,
  protectImages: false,
  preventImageDrag: false,
  blockImageContextMenu: false,
  sourceLinkLabel: 'Источник:',
  sourceUrl: '',
}

export function resolveContentProtection(
  protection: ContentBlock['protection'],
  pageProtection: ResolvedContentProtection = noProtection,
): ResolvedContentProtection {
  if (protection?.mode === 'disabled') {
    return noProtection
  }

  if (protection?.mode === 'custom') {
    return {
      ...pageProtection,
      textMode: protection.textMode || pageProtection.textMode,
      disableTextSelection: protection.disableTextSelection === true,
      blockContextMenu: protection.blockContextMenu === true,
      protectImages: protection.protectImages === true,
      preventImageDrag:
        protection.protectImages === true && protection.preventImageDrag !== false,
      blockImageContextMenu:
        protection.protectImages === true && protection.blockImageContextMenu !== false,
    }
  }

  return pageProtection
}