import React from 'react'
import RichText from '@/components/RichText'
import ContentProtectionClient from '@/components/ContentProtection/Component'

import type { ContentBlock as ContentBlockProps } from '@/payload-types'
import {
  noProtection,
  resolveContentProtection,
} from './protection'
import type { ResolvedContentProtection } from './protection'

export type { ResolvedContentProtection } from './protection'

interface ContentBlockComponentProps extends ContentBlockProps {
  disableInnerContainer?: boolean
  compactSpacing?: boolean
  pageProtection?: ResolvedContentProtection
}

export const ContentBlock: React.FC<ContentBlockComponentProps> = ({
  richText,
  protection,
  pageProtection = noProtection,
  disableInnerContainer = false,
  compactSpacing = false,
}) => {
  const effectiveProtection = resolveContentProtection(protection, pageProtection)

  return (
    <div className={disableInnerContainer ? undefined : (compactSpacing ? 'container my-8' : 'container my-16')}>
      <ContentProtectionClient settings={effectiveProtection}>
        {richText && <RichText data={richText} enableGutter={false} enableMediaModal pageProtection={effectiveProtection} />}
      </ContentProtectionClient>
    </div>
  )
}