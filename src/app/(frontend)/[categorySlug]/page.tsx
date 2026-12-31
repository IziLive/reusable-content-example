import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import { permanentRedirect } from 'next/navigation'
import { cache } from 'react'
import configPromise from '@payload-config'
import { getPayload, type RequiredDataFromCollectionSlug } from 'payload'

import { PayloadRedirects } from '@/components/PayloadRedirects'
import { homeStatic } from '@/endpoints/seed/home-static'
import { generateMeta } from '@/utilities/generateMeta'

import CategoryPage, { generateCategoryMetadata } from '../[slug]/categoryPage'
import RenderPage from '../[slug]/renderPage'

export const dynamic = 'force-dynamic'

type Args = {
  params: Promise<{
    categorySlug?: string
  }>
}

export default async function Page({ params }: Args) {
  const { isEnabled: draft } = await draftMode()
  const { categorySlug = 'home' } = await params
  const decodedSlug = decodeURIComponent(categorySlug)

  const category = await queryCategoryBySlug({ slug: decodedSlug })
  if (category) {
    return <CategoryPage params={Promise.resolve({ slug: decodedSlug })} />
  }

  let page: RequiredDataFromCollectionSlug<'pages'> | null = await queryPageBySlug({
    slug: decodedSlug,
  })

  if (!page && categorySlug === 'home') {
    page = homeStatic
  }

  if (!page) {
    return <PayloadRedirects url={`/${decodedSlug}`} />
  }

  const primaryCategorySlug = getPrimaryCategorySlug(page)
  if (primaryCategorySlug && !draft) {
    permanentRedirect(`/${encodeURIComponent(primaryCategorySlug)}/${encodeURIComponent(decodedSlug)}`)
  }

  return <RenderPage page={page} />
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const { categorySlug = 'home' } = await params
  const decodedSlug = decodeURIComponent(categorySlug)
  const category = await queryCategoryBySlug({ slug: decodedSlug })

  if (category) {
    return generateCategoryMetadata({ params: Promise.resolve({ slug: decodedSlug }) })
  }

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

const getPrimaryCategorySlug = (page: { listing?: { categories?: unknown[] | null } | null }): string | null => {
  const first = page.listing?.categories?.[0]
  if (!first || typeof first !== 'object' || !('slug' in first)) return null
  const slug = (first as { slug?: unknown }).slug
  return typeof slug === 'string' && slug.length > 0 ? slug : null
}

const queryCategoryBySlug = cache(async ({ slug }: { slug: string }) => {
  const payload = await getPayload({ config: configPromise })
  const result = await payload.find({
    collection: 'categories',
    depth: 0,
    limit: 1,
    pagination: false,
    overrideAccess: false,
    where: { slug: { equals: slug } },
  })
  return result.docs?.[0] || null
})
