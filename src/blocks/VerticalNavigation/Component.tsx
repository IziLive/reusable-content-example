import React from 'react'
import type { SerializedEditorState } from 'lexical'

import type { Page } from '@/payload-types'
import { RenderBlocks } from '@/blocks/RenderBlocks'
import RichText from '@/components/RichText'
import {
  VerticalNavigationClient,
  type VerticalNavigationEntry,
} from './Navigation.client'

interface SectionData {
  id?: string | null
  type?: 'link' | 'faq' | null
  label?: string | null
  anchor?: string | null
  content?: Page['layout'] | null
  answer?: SerializedEditorState | null
  children?: SectionData[] | null
}

interface VerticalNavigationBlockProps {
  items?: SectionData[] | null
  defaultActive?: string | null
  accordionMode?: 'single' | 'multiple' | null
  disableInnerContainer?: boolean
}

const renderSection = (section: SectionData, index: number): VerticalNavigationEntry => ({
  id: section.id || `${section.anchor || section.label || 'section'}-${index}`,
  type: section.type === 'faq' ? 'faq' : 'link',
  label: section.label || 'Без названия',
  anchor: section.anchor || `section-${index + 1}`,
  content: section.content?.length ? (
    <RenderBlocks
      blocks={section.content as Page['layout'][number][]}
      disableInnerContainer
    />
  ) : null,
  answer: section.answer ? (
    <RichText data={section.answer} enableGutter={false} enableMediaModal />
  ) : null,
  children: (section.children || []).map((child, childIndex) =>
    renderSection(child, childIndex),
  ),
})

export const VerticalNavigationBlock: React.FC<VerticalNavigationBlockProps> = ({
  items,
  defaultActive,
  accordionMode = 'single',
  disableInnerContainer = false,
}) => {
  const navigationItems = (items || []).map((item, index) => renderSection(item, index))

  return (
    <div className={disableInnerContainer ? undefined : 'container'}>
      <VerticalNavigationClient
        items={navigationItems}
        defaultActive={defaultActive}
        accordionMode={accordionMode}
      />
    </div>
  )
}
