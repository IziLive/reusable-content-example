import React from 'react'
import RichText from '@/components/RichText'

import type { ContentBlock as ContentBlockProps } from '@/payload-types'

interface ContentBlockComponentProps extends ContentBlockProps {
  disableInnerContainer?: boolean
}

export const ContentBlock: React.FC<ContentBlockComponentProps> = ({
  richText,
  disableInnerContainer = false,
}) => {
  return (
    <div className={disableInnerContainer ? undefined : 'container my-16'}>
      {richText && <RichText data={richText} enableGutter={false} enableMediaModal />}
    </div>
  )
}
