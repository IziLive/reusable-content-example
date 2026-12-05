import React, { Fragment } from 'react'

import type { Page } from '@/payload-types'

import { ContentBlock } from '@/blocks/Content/Component'
import { FormBlock } from '@/blocks/FormBlock/Component'
import { ReusableContentBlock } from '@/blocks/ReusableContent/Component'
import { VerticalNavigationBlock } from '@/blocks/VerticalNavigation/Component'
import { RelatedMaterialsBlock } from '@/blocks/RelatedMaterials/Component'
import { CommentsBlock } from '@/blocks/Comments/Component'
import { PollBlock } from '@/blocks/Poll/Component'

const blockComponents = {
  content: ContentBlock,
  formBlock: FormBlock,
  reusableContent: ReusableContentBlock,
  verticalNavigation: VerticalNavigationBlock,
  relatedMaterials: RelatedMaterialsBlock,
  comments: CommentsBlock,
  poll: PollBlock,
}

interface RenderBlocksProps {
  blocks: Page['layout'][0][]
  disableInnerContainer?: boolean
  currentPageId?: string | number
  currentPageCategories?: Array<string | number | { id?: string | number | null } | null>
  relatedMaterialsMaxColumns?: 2
  autoComments?: boolean
  commentsEnabled?: boolean
}

export const RenderBlocks: React.FC<RenderBlocksProps> = ({
  blocks,
  disableInnerContainer = false,
  currentPageId,
  currentPageCategories,
  relatedMaterialsMaxColumns,
  autoComments = false,
  commentsEnabled = true,
}) => {
  const hasBlocks = blocks && Array.isArray(blocks) && blocks.length > 0
  let automaticCommentsRendered = false

  if (hasBlocks) {
    return (
      <Fragment>
        {blocks.map((block, index) => {
          const { blockType } = block
          if (!blockType || !(blockType in blockComponents)) return null
          if (blockType === 'comments' && !commentsEnabled) return null

          const Block = blockComponents[blockType] as React.ComponentType<any>
          const renderedBlock = (
            <div className={disableInnerContainer ? undefined : 'my-16'} key={index}>
              <Block
                {...block}
                pageID={currentPageId}
                disableInnerContainer={disableInnerContainer}
                currentPageId={currentPageId}
                currentPageCategories={currentPageCategories}
                relatedMaterialsMaxColumns={relatedMaterialsMaxColumns}
              />
            </div>
          )

          const shouldInsertComments =
            autoComments && blockType === 'content' && !automaticCommentsRendered
          if (shouldInsertComments) automaticCommentsRendered = true

          return (
            <Fragment key={index}>
              {renderedBlock}
              {shouldInsertComments && currentPageId != null ? (
                <div className={disableInnerContainer ? undefined : 'my-16'} key={`auto-comments-${index}`}>
                  <CommentsBlock pageID={currentPageId} disableInnerContainer={disableInnerContainer} />
                </div>
              ) : null}
            </Fragment>
          )
        })}
      </Fragment>
    )
  }

  return null
}
