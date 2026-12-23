import React from 'react'

import type { ReusableContentBlock as ReusableContentBlockProps } from '@/payload-types'

import { RenderBlocks } from '@/blocks/RenderBlocks'
import type { ResolvedContentProtection } from '@/blocks/Content/Component'

interface ReusableContentBlockComponentProps extends ReusableContentBlockProps {
  disableInnerContainer?: boolean
  pageProtection?: ResolvedContentProtection
}

export const ReusableContentBlock: React.FC<ReusableContentBlockComponentProps> = (props) => {
  const {
    content,
    template,
    useTemplateValues,
    disableInnerContainer = false,
    pageProtection,
  } = props

  const contentToRender = !useTemplateValues
    ? content
    : typeof template === 'object'
      ? template?.content
      : null

  return (
    <div className={disableInnerContainer ? undefined : 'container my-16'}>
      {contentToRender && contentToRender.length > 0 ? (
        <RenderBlocks
          blocks={contentToRender}
          disableInnerContainer={disableInnerContainer}
          pageProtection={pageProtection}
        />
      ) : (
        <></>
      )}
    </div>
  )
}
