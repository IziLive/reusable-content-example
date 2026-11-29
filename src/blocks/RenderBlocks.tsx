import React, { Fragment } from 'react'

import type { Page } from '@/payload-types'

import { ContentBlock } from '@/blocks/Content/Component'
import { FormBlock } from '@/blocks/FormBlock/Component'
import { ReusableContentBlock } from '@/blocks/ReusableContent/Component'
import { VerticalNavigationBlock } from '@/blocks/VerticalNavigation/Component'

const blockComponents = {
  content: ContentBlock,
  formBlock: FormBlock,
  reusableContent: ReusableContentBlock,
  verticalNavigation: VerticalNavigationBlock,
}

interface RenderBlocksProps {
  blocks: Page['layout'][0][]
  disableInnerContainer?: boolean
}

export const RenderBlocks: React.FC<RenderBlocksProps> = ({
  blocks,
  disableInnerContainer = false,
}) => {
  const hasBlocks = blocks && Array.isArray(blocks) && blocks.length > 0

  if (hasBlocks) {
    return (
      <Fragment>
        {blocks.map((block, index) => {
          const { blockType } = block

          if (blockType && blockType in blockComponents) {
            const Block = blockComponents[blockType]

            if (Block) {
              return (
                <div
                  className={disableInnerContainer ? undefined : 'my-16'}
                  key={index}
                >
                  {/* @ts-expect-error there may be some mismatch between the expected types here */}
                  <Block {...block} disableInnerContainer={disableInnerContainer} />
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
