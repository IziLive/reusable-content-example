import React from 'react'

import type { Page } from '@/payload-types'
import { RenderBlocks } from '@/blocks/RenderBlocks'
import {
  VerticalNavigationClient,
  type VerticalNavigationEntry,
} from './Navigation.client'

interface SectionData {
  id?: string | null
  label?: string | null
  anchor?: string | null
  content?: Page['layout'] | null
  children?: SectionData[] | null
}

interface VerticalNavigationBlockProps {
  items?: SectionData[] | null
  defaultActive?: string | null
  disableInnerContainer?: boolean
}

const renderSection = (section: SectionData, index: number): VerticalNavigationEntry => ({
  id: section.id || `${section.anchor || 'section'}-${index}`,
  label: section.label || 'Без названия',
  anchor: section.anchor || `section-${index + 1}`,
  content: section.content?.length ? (
    <RenderBlocks
      blocks={section.content as Page['layout'][number][]}
      disableInnerContainer
    />
  ) : null,
  children: (section.children || []).map((child, childIndex) =>
    renderSection(child, childIndex),
  ),
})

export const VerticalNavigationBlock: React.FC<VerticalNavigationBlockProps> = ({
  items,
  defaultActive,
  disableInnerContainer = false,
}) => {
  const navigationItems = (items || []).map((item, index) => renderSection(item, index))

  return (
    <div className={disableInnerContainer ? undefined : 'container'}>
      <VerticalNavigationClient items={navigationItems} defaultActive={defaultActive} />
    </div>
  )
}
