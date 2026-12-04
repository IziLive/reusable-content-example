import type { Metadata } from 'next'

import { PayloadRedirects } from '@/components/PayloadRedirects'
import configPromise from '@payload-config'
import { getPayload, type RequiredDataFromCollectionSlug } from 'payload'
import { draftMode } from 'next/headers'
import React, { cache } from 'react'
import { homeStatic } from '@/endpoints/seed/home-static'

import { RenderBlocks } from '@/blocks/RenderBlocks'
import { RenderHero } from '@/heros/RenderHero'
import { generateMeta } from '@/utilities/generateMeta'
import PageClient from './page.client'
import { LivePreviewListener } from '@/components/LivePreviewListener'

export const dynamic = 'force-dynamic'

type Args = {
  params: Promise<{
    slug?: string
  }>
}

export default async function Page({ params: paramsPromise }: Args) {
  const { isEnabled: draft } = await draftMode()
  const { slug = 'home' } = await paramsPromise
  const decodedSlug = decodeURIComponent(slug)
  const url = '/' + decodedSlug
  let page: RequiredDataFromCollectionSlug<'pages'> | null

  page = await queryPageBySlug({ slug: decodedSlug })

  if (!page && slug === 'home') {
    page = homeStatic
  }

  if (!page) return <PayloadRedirects url={url} />

  const { hero, layout, topArea, sidebar, bottomArea } = page
  const currentPageId = page.id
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
  const autoCommentsInTopArea = autoComments && (topArea ?? []).some((block) => block.blockType === 'content')

  return (
    <article className="pt-16 pb-24">
      <PageClient />
      {draft && <LivePreviewListener />}
      <RenderHero {...hero} />

      {topArea && topArea.length > 0 && (
        <RenderBlocks
          blocks={topArea}
          currentPageId={currentPageId}
          currentPageCategories={currentPageCategories}
          autoComments={autoCommentsInTopArea}
          commentsEnabled={commentsEnabled}
        />
      )}

      {hasSidebar ? (
        <div className={`container grid grid-cols-1 gap-8 ${sidebarGridClass}`}>
          <div className="min-w-0 space-y-16">
            <RenderBlocks
              blocks={layout}
              disableInnerContainer
              currentPageId={currentPageId}
              currentPageCategories={currentPageCategories}
              autoComments={autoComments && !autoCommentsInTopArea}
              commentsEnabled={commentsEnabled}
            />
          </div>
          <aside className="min-w-0 space-y-16">
            <RenderBlocks
              blocks={sidebar?.blocks ?? []}
              disableInnerContainer
              currentPageId={currentPageId}
              currentPageCategories={currentPageCategories}
              commentsEnabled={commentsEnabled}
            />
          </aside>
        </div>
      ) : (
        <RenderBlocks
          blocks={layout}
          currentPageId={currentPageId}
          currentPageCategories={currentPageCategories}
          autoComments={autoComments && !autoCommentsInTopArea}
          commentsEnabled={commentsEnabled}
        />
      )}

      {bottomArea && bottomArea.length > 0 && (
        <RenderBlocks
          blocks={bottomArea}
          currentPageId={currentPageId}
          currentPageCategories={currentPageCategories}
          commentsEnabled={commentsEnabled}
        />
      )}
    </article>
  )
}

export async function generateMetadata({ params: paramsPromise }: Args): Promise<Metadata> {
  const { slug = 'home' } = await paramsPromise
  const decodedSlug = decodeURIComponent(slug)
  const page = await queryPageBySlug({ slug: decodedSlug })
  return generateMeta({ doc: page })
}

const queryPageBySlug = cache(async ({ slug }: { slug: string }) => {
  const { isEnabled: draft } = await draftMode()
  const payload = await getPayload({ config: configPromise })

  const result = await payload.find({
    collection: 'pages',
    depth: 2,
    draft,
    limit: 1,
    pagination: false,
    overrideAccess: draft,
    where: {
      slug: { equals: slug },
    },
  })

  return result.docs?.[0] || null
})
