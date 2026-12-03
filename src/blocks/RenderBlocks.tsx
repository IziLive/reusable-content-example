import React, { Fragment } from 'react'

import type { Page } from '@/payload-types'

import { ContentBlock } from '@/blocks/Content/Component'
import { FormBlock } from '@/blocks/FormBlock/Component'
import { ReusableContentBlock } from '@/blocks/ReusableContent/Component'
import { VerticalNavigationBlock } from '@/blocks/VerticalNavigation/Component'
import { RelatedMaterialsBlock } from '@/blocks/RelatedMaterials/Component'

const blockComponents = {
  content: ContentBlock,
  formBlock: FormBlock,
  reusableContent: ReusableContentBlock,
  verticalNavigation: VerticalNavigationBlock,
  relatedMaterials: RelatedMaterialsBlock,
}

interface RenderBlocksProps {
  blocks: Page['layout'][0][]
  disableInnerContainer?: boolean
  currentPageId?: string | number
  currentPageCategories?: Array<string | number | { id?: string | number | null } | null>
  relatedMaterialsMaxColumns?: 2
}

export const RenderBlocks: React.FC<RenderBlocksProps> = ({
  blocks,
  disableInnerContainer = false,
  currentPageId,
  currentPageCategories,
  relatedMaterialsMaxColumns,
}) => {
  const hasBlocks = blocks && Array.isArray(blocks) && blocks.length > 0

  if (hasBlocks) {
    return (
      <Fragment>
        {blocks.map((block, index) => {
          const { blockType } = block

          if (blockType && blockType in blockComponents) {
            // Each block has its own props; the shared renderer supplies additional context.
            const Block = blockComponents[blockType] as React.ComponentType<any>

            if (Block) {
              return (
                <div
                  className={disableInnerContainer ? undefined : 'my-16'}
                  key={index}
                >
                  <Block
                    {...block}
                    disableInnerContainer={disableInnerContainer}
                    currentPageId={currentPageId}
                    currentPageCategories={currentPageCategories}
                    relatedMaterialsMaxColumns={relatedMaterialsMaxColumns}
                  />
                </div>
              )
            }
          }
          return null
        })}
      </Fragment>
    )
  }

  return null
}
