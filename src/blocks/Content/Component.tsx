import React from 'react'
import RichText from '@/components/RichText'
import ContentProtectionClient from '@/components/ContentProtection/Component'

import type { ContentBlock as ContentBlockProps } from '@/payload-types'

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

interface ContentBlockComponentProps extends ContentBlockProps {
  protection?: {
    mode?: 'inherit' | 'custom' | 'disabled' | null
    textMode?: 'allow' | 'block' | 'append-source' | null
    protectImages?: boolean | null
    disableTextSelection?: boolean | null
    blockContextMenu?: boolean | null
    preventImageDrag?: boolean | null
    blockImageContextMenu?: boolean | null
  } | null
  disableInnerContainer?: boolean
  pageProtection?: ResolvedContentProtection
}

const noProtection: ResolvedContentProtection = {
  textMode: 'allow',
  disableTextSelection: false,
  blockContextMenu: false,
  protectImages: false,
  preventImageDrag: false,
  blockImageContextMenu: false,
  sourceLinkLabel: 'Источник:',
  sourceUrl: '',
}

export const ContentBlock: React.FC<ContentBlockComponentProps> = ({
  richText,
  protection,
  pageProtection = noProtection,
  disableInnerContainer = false,
}) => {
  let effectiveProtection = pageProtection

  if (protection?.mode === 'disabled') {
    effectiveProtection = noProtection
  } else if (protection?.mode === 'custom') {
    effectiveProtection = {
      ...pageProtection,
      textMode: protection.textMode || pageProtection.textMode,
      disableTextSelection: protection.disableTextSelection === true,
      blockContextMenu: protection.blockContextMenu === true,
      protectImages: protection.protectImages === true,
      preventImageDrag: protection.protectImages === true && protection.preventImageDrag !== false,
      blockImageContextMenu: protection.protectImages === true && protection.blockImageContextMenu !== false,
    }
  }

  return (
    <div className={disableInnerContainer ? undefined : 'container my-16'}>
      <ContentProtectionClient settings={effectiveProtection}>
        {richText && <RichText data={richText} enableGutter={false} enableMediaModal />}
      </ContentProtectionClient>
    </div>
  )
}
