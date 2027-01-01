import configPromise from '@payload-config'
import { getPayload, type RequiredDataFromCollectionSlug } from 'payload'
import { draftMode } from 'next/headers'
import React from 'react'

import { RenderBlocks } from '@/blocks/RenderBlocks'
import { RenderHero } from '@/heros/RenderHero'
import {
  MediumImpactHeroContent,
  MediumImpactHeroImage,
} from '@/heros/MediumImpact'
import { getOpenGraphData } from '@/utilities/generateMeta'
import { OpenGraphMetadata } from '@/components/OpenGraphMetadata'
import PageClient from './page.client'
import { LivePreviewListener } from '@/components/LivePreviewListener'
import { getServerSideURL } from '@/utilities/getURL'
import type { ResolvedContentProtection } from '@/blocks/Content/Component'

type RenderPageProps = {
  page: RequiredDataFromCollectionSlug<'pages'>
  canonicalPath?: string
}

export default async function RenderPage({ page, canonicalPath }: RenderPageProps) {
  const { isEnabled: draft } = await draftMode()
  const decodedSlug = typeof page.slug === 'string' ? page.slug : ''
  const url = canonicalPath || (decodedSlug ? `/${decodedSlug}` : '/')
  const { hero, layout, topArea, sidebar, bottomArea } = page
  const openGraph = {
    ...getOpenGraphData(page),
    url: new URL(url, getServerSideURL()).toString(),
  }
  const currentPageId = page.id
  const payload = await getPayload({ config: configPromise })
  const globalProtection = await payload.findGlobal({
    slug: 'content-protection',
    depth: 0,
    overrideAccess: true,
  }).catch(() => null) as Record<string, any> | null

  const pageProtectionConfig = (page as any).contentProtection
  const defaultProtection: ResolvedContentProtection = {
    textMode: globalProtection?.textMode === 'block' || globalProtection?.textMode === 'append-source'
      ? globalProtection.textMode
      : 'allow',
    disableTextSelection: globalProtection?.disableTextSelection === true,
    blockContextMenu: globalProtection?.blockContextMenu === true,
    protectImages: globalProtection?.protectImages === true,
    preventImageDrag: globalProtection?.preventImageDrag !== false,
    blockImageContextMenu: globalProtection?.blockImageContextMenu !== false,
    sourceLinkLabel: typeof globalProtection?.sourceLinkLabel === 'string'
      ? globalProtection.sourceLinkLabel
      : 'Источник:',
    sourceUrl: `${getServerSideURL().replace(/\/+$/, '')}${decodedSlug === 'home' ? '' : url}`,
  }
  const pageProtection: ResolvedContentProtection =
    pageProtectionConfig?.mode === 'disabled'
      ? {
          ...defaultProtection,
          textMode: 'allow',
          disableTextSelection: false,
          blockContextMenu: false,
          protectImages: false,
          preventImageDrag: false,
          blockImageContextMenu: false,
        }
      : pageProtectionConfig?.mode === 'custom'
        ? {
            ...defaultProtection,
            textMode: pageProtectionConfig.textMode || 'allow',
            disableTextSelection: pageProtectionConfig.disableTextSelection === true,
            blockContextMenu: pageProtectionConfig.blockContextMenu === true,
            protectImages: pageProtectionConfig.protectImages === true,
            preventImageDrag: pageProtectionConfig.preventImageDrag !== false,
            blockImageContextMenu: pageProtectionConfig.blockImageContextMenu !== false,
          }
        : defaultProtection
  const currentPageCategories = page.listing?.categories || []
  const commentsEnabled = page.commentsEnabled !== false
  const hasSidebar = Boolean(sidebar?.enabled && sidebar.blocks && sidebar.blocks.length > 0)
  const sidebarGridClass =
    sidebar?.width === 'oneQuarter'
      ? 'lg:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]'
      : sidebar?.width === 'oneHalf'
        ? 'lg:grid-cols-2'
        : 'lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]'

  const allPageBlocks = [
    ...(topArea ?? []),
    ...(layout ?? []),
    ...(sidebar?.blocks ?? []),
    ...(bottomArea ?? []),
  ]
  const hasManualCommentsBlock = allPageBlocks.some((block) => block.blockType === 'comments')
  const autoComments = commentsEnabled && !hasManualCommentsBlock

  const isMediumImpact = hero?.type === 'mediumImpact'
  const mediumImpactTitleDate = (
    <div className="mt-12 mb-4">
      <h1 className="mb-2 text-4xl font-bold tracking-tight">{page.title}</h1>
      {page.publishedAt && (
        <time
          className="block text-sm text-muted-foreground"
          dateTime={page.publishedAt}
        >
          {new Intl.DateTimeFormat('ru-RU', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          }).format(new Date(page.publishedAt))}
        </time>
      )}
    </div>
  )

  return (
    <article className={isMediumImpact ? 'pt-0 pb-24' : 'pt-16 pb-24'}>
      <PageClient />
      <OpenGraphMetadata {...openGraph} />
      {draft && <LivePreviewListener />}
      {draft && page._status !== 'published' && (
        <div className="container">
          <div className="mb-6 rounded-md border border-amber-500 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
            Черновик — не опубликован. Эта версия видна только в режиме предварительного просмотра.
          </div>
        </div>
      )}

      {!isMediumImpact && <RenderHero {...hero} />}

      {topArea && topArea.length > 0 && (
        <RenderBlocks
          blocks={topArea}
          reduceTopSpacing
          currentPageId={currentPageId}
          currentPageCategories={currentPageCategories}
          commentsEnabled={commentsEnabled}
          pageProtection={pageProtection}
        />
      )}

      {isMediumImpact && <MediumImpactHeroContent {...hero} />}

      {isMediumImpact ? (
        hasSidebar ? (
          <div className={`container grid grid-cols-1 gap-8 ${sidebarGridClass}`}>
            <div className="min-w-0 space-y-4">
              <div className={!hero.richText && !(Array.isArray(hero.links) && hero.links.length > 0) ? 'mt-10' : 'lg:mt-10'}>
                <MediumImpactHeroImage {...hero} />
              {isMediumImpact && mediumImpactTitleDate}
              </div>
              <RenderBlocks
                blocks={layout}
                disableInnerContainer
                currentPageId={currentPageId}
                currentPageCategories={currentPageCategories}
                commentsEnabled={commentsEnabled}
                pageProtection={pageProtection}
                autoCommentsAfterContent={autoComments}
              />
            </div>
            <aside className="min-w-0 space-y-16">
              <RenderBlocks
                blocks={sidebar?.blocks ?? []}
                disableInnerContainer
                alignFirstBlockToRelatedMaterials
                currentPageId={currentPageId}
                currentPageCategories={currentPageCategories}
                commentsEnabled={commentsEnabled}
                pageProtection={pageProtection}
              />
            </aside>
          </div>
        ) : (
          <>
            <div className="container">
              <MediumImpactHeroImage {...hero} />
              {isMediumImpact && mediumImpactTitleDate}
            </div>
            <RenderBlocks
              blocks={layout}
              currentPageId={currentPageId}
              currentPageCategories={currentPageCategories}
              commentsEnabled={commentsEnabled}
              pageProtection={pageProtection}
              autoCommentsAfterContent={autoComments}
            />
          </>
        )
      ) : hasSidebar ? (
        <div className={`container grid grid-cols-1 gap-8 ${sidebarGridClass}`}>
          <div className="min-w-0 space-y-16">
            <RenderBlocks
              blocks={layout}
              disableInnerContainer
              currentPageId={currentPageId}
              currentPageCategories={currentPageCategories}
              commentsEnabled={commentsEnabled}
              pageProtection={pageProtection}
              autoCommentsAfterContent={autoComments}
            />
          </div>
          <aside className="min-w-0 space-y-16">
            <RenderBlocks
              blocks={sidebar?.blocks ?? []}
              disableInnerContainer
              currentPageId={currentPageId}
              currentPageCategories={currentPageCategories}
              commentsEnabled={commentsEnabled}
              pageProtection={pageProtection}
            />
          </aside>
        </div>
      ) : (
        <RenderBlocks
          blocks={layout}
          currentPageId={currentPageId}
          currentPageCategories={currentPageCategories}
          commentsEnabled={commentsEnabled}
          pageProtection={pageProtection}
          autoCommentsAfterContent={autoComments}
        />
      )}

      {bottomArea && bottomArea.length > 0 && (
        <RenderBlocks
          blocks={bottomArea}
          currentPageId={currentPageId}
          currentPageCategories={currentPageCategories}
          commentsEnabled={commentsEnabled}
          pageProtection={pageProtection}
        />
      )}
    </article>
  )
}

