import React, { Fragment } from 'react'

import type { Page } from '@/payload-types'

import { ContentBlock } from '@/blocks/Content/Component'
import { FormBlock } from '@/blocks/FormBlock/Component'
import { ReusableContentBlock } from '@/blocks/ReusableContent/Component'
import { VerticalNavigationBlock } from '@/blocks/VerticalNavigation/Component'
import { RelatedMaterialsBlock } from '@/blocks/RelatedMaterials/Component'
import { CommentsBlock } from '@/blocks/Comments/Component'
import { PollBlock } from '@/blocks/Poll/Component'
import { QuizBlock } from '@/blocks/Quiz/Component'
import type { ResolvedContentProtection } from '@/blocks/Content/Component'

const blockComponents = {
  content: ContentBlock,
  formBlock: FormBlock,
  reusableContent: ReusableContentBlock,
  verticalNavigation: VerticalNavigationBlock,
  relatedMaterials: RelatedMaterialsBlock,
  comments: CommentsBlock,
  poll: PollBlock,
  quiz: QuizBlock,
}

interface RenderBlocksProps {
  blocks: Page['layout'][0][]
  disableInnerContainer?: boolean
  reduceTopSpacing?: boolean
  currentPageId?: string | number
  currentPageCategories?: Array<string | number | { id?: string | number | null } | null>
  relatedMaterialsMaxColumns?: 2
  alignFirstBlockToRelatedMaterials?: boolean
  commentsEnabled?: boolean
  autoCommentsAfterContent?: boolean
  pageProtection?: ResolvedContentProtection
}

export const RenderBlocks: React.FC<RenderBlocksProps> = ({
  blocks,
  disableInnerContainer = false,
  reduceTopSpacing = false,
  currentPageId,
  currentPageCategories,
  relatedMaterialsMaxColumns,
  alignFirstBlockToRelatedMaterials = false,
  commentsEnabled = true,
  autoCommentsAfterContent = false,
  pageProtection,
}) => {
  const hasBlocks = blocks && Array.isArray(blocks) && blocks.length > 0

  if (hasBlocks) {
    const lastContentIndex = autoCommentsAfterContent
      ? blocks.reduce((lastIndex, block, index) => (block.blockType === 'content' ? index : lastIndex), -1)
      : -1

    return (
      <Fragment>
        {blocks.map((block, index) => {
          const { blockType } = block
          if (!blockType || !(blockType in blockComponents)) return null
          if (blockType === 'comments' && !commentsEnabled) return null

          const Block = blockComponents[blockType] as React.ComponentType<any>
          return (
            <Fragment key={index}>
              <div className={disableInnerContainer ? (alignFirstBlockToRelatedMaterials && index === 0 && blockType !== 'relatedMaterials' ? 'mt-10' : undefined) : (reduceTopSpacing && index === 0 ? 'mt-8 mb-4' : 'my-16')}>
                <Block
                  {...block}
                  pageID={currentPageId}
                  disableInnerContainer={disableInnerContainer}
                  compactSpacing={reduceTopSpacing && index === 0}
                  currentPageId={currentPageId}
                  currentPageCategories={currentPageCategories}
                  relatedMaterialsMaxColumns={relatedMaterialsMaxColumns}
                  pageProtection={pageProtection}
                />
              </div>
              {autoCommentsAfterContent && commentsEnabled && currentPageId != null &&
                (index === lastContentIndex || (lastContentIndex === -1 && index === blocks.length - 1)) ? (
                <div className="my-16">
                  <CommentsBlock pageID={currentPageId} />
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
