import React from 'react'
import type { SerializedEditorState } from 'lexical'
import type { ContentBlock } from '@/payload-types'

import ContentProtectionClient from '@/components/ContentProtection/Component'
import {
  noProtection,
  resolveContentProtection,
  type ResolvedContentProtection,
} from '@/blocks/Content/protection'
import {
  VerticalNavigationClient,
  type VerticalNavigationEntry,
} from '@/blocks/VerticalNavigation/Navigation.client'

interface SectionContentBlock {
  id?: string | null
  richText?: SerializedEditorState | null
  protection?: ContentBlock['protection']
}

interface SectionData {
  id?: string | null
  type?: 'link' | 'faq' | null
  label?: string | null
  anchor?: string | null
  content?: SectionContentBlock[] | null
  answer?: SerializedEditorState | null
  children?: SectionData[] | null
}

interface EmbeddedVerticalNavigationFields {
  items?: SectionData[] | null
  defaultActive?: string | null
  accordionMode?: 'single' | 'multiple' | null
}

interface EmbeddedVerticalNavigationProps {
  fields?: EmbeddedVerticalNavigationFields | null
  pageProtection?: ResolvedContentProtection
  renderRichText: (
    data: SerializedEditorState,
    protection: ResolvedContentProtection,
  ) => React.ReactNode
}

const renderSection = (
  section: SectionData,
  index: number,
  pageProtection: ResolvedContentProtection,
  renderRichText: EmbeddedVerticalNavigationProps['renderRichText'],
): VerticalNavigationEntry => ({
  id: section.id || `${section.anchor || section.label || 'section'}-${index}`,
  type: section.type === 'faq' ? 'faq' : 'link',
  label: section.label || 'Без названия',
  anchor: section.anchor || `section-${index + 1}`,
  content: section.content?.length
    ? section.content.map((block, blockIndex) => {
        if (!block.richText) return null

        const protection = resolveContentProtection(block.protection, pageProtection)

        return (
          <ContentProtectionClient
            key={block.id || `content-${blockIndex}`}
            settings={protection}
          >
            {renderRichText(block.richText, protection)}
          </ContentProtectionClient>
        )
      })
    : null,
  answer: section.answer ? (
    <ContentProtectionClient settings={pageProtection}>
      {renderRichText(section.answer, pageProtection)}
    </ContentProtectionClient>
  ) : null,
  children: (section.children || []).map((child, childIndex) =>
    renderSection(child, childIndex, pageProtection, renderRichText),
  ),
})

export default function EmbeddedVerticalNavigation({
  fields,
  pageProtection = noProtection,
  renderRichText,
}: EmbeddedVerticalNavigationProps) {
  const items = (fields?.items || []).map((item, index) =>
    renderSection(item, index, pageProtection, renderRichText),
  )

  if (!items.length) return null

  return (
    <VerticalNavigationClient
      items={items}
      defaultActive={fields?.defaultActive}
      accordionMode={fields?.accordionMode ?? 'single'}
    />
  )
}