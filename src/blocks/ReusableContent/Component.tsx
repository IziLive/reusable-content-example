import React from 'react'

import type { ReusableContentBlock as ReusableContentBlockProps } from '@/payload-types'

import { RenderBlocks } from '@/blocks/RenderBlocks'

interface ReusableContentBlockComponentProps extends ReusableContentBlockProps {
  disableInnerContainer?: boolean
}

export const ReusableContentBlock: React.FC<ReusableContentBlockComponentProps> = (props) => {
  const {
    content,
    template,
    useTemplateValues,
    disableInnerContainer = false,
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
        />
      ) : (
        <></>
      )}
    </div>
  )
}
