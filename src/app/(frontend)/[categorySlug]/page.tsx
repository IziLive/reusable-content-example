import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import { permanentRedirect } from 'next/navigation'
import { cache } from 'react'
import configPromise from '@payload-config'
import { getPayload, type RequiredDataFromCollectionSlug } from 'payload'

import type { NavigationMenu } from '@/payload-types'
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

type MenuItem = NonNullable<NavigationMenu['items']>[number]

type HomepageTarget =
  | { type: 'page'; page: RequiredDataFromCollectionSlug<'pages'> }
  | { type: 'category'; slug: string }

const withRootCanonical = (metadata: Metadata): Metadata => ({
  ...metadata,
  alternates: {
    ...metadata.alternates,
    canonical: '/',
  },
})

const queryHomepageTarget = cache(async (): Promise<HomepageTarget | null> => {
  const { isEnabled: draft } = await draftMode()
  const payload = await getPayload({ config: configPromise })

  const menus = await payload.find({
    collection: 'navigation-menus',
    depth: 0,
    limit: 1000,
    pagination: false,
    overrideAccess: false,
  })

  const homepageItem = menus.docs
    .flatMap((menu) => (menu.items ?? []) as MenuItem[])
    .find(
      (item) =>
        item.isHome === true &&
        item.linkType === 'reference' &&
        item.reference != null,
    )

  const reference = homepageItem?.reference
  if (!reference) return null

  const value = reference.value
  const id = typeof value === 'object' && value !== null ? value.id : value

  if (reference.relationTo === 'pages') {
    const pageResult = await payload.find({
      collection: 'pages',
      depth: 2,
      draft,
      limit: 1,
      pagination: false,
      overrideAccess: draft,
      where: draft
        ? { id: { equals: id } }
        : {
            and: [
              { id: { equals: id } },
              { _status: { equals: 'published' } },
            ],
          },
    })
    const page = pageResult.docs[0]

    return page ? { type: 'page', page } : null
  }

  if (reference.relationTo === 'categories') {
    const category = await payload.findByID({
      collection: 'categories',
      id,
      depth: 0,
      overrideAccess: false,
    })

    return category?.slug
      ? { type: 'category', slug: category.slug }
      : null
  }

  return null
})

export default async function Page({ params }: Args) {
  const { isEnabled: draft } = await draftMode()
  const { categorySlug } = await params

  // The assigned Navigation Menu item controls only the site root (/).
  if (!categorySlug) {
    const homepage = await queryHomepageTarget()

    if (homepage?.type === 'category') {
      return <CategoryPage params={Promise.resolve({ slug: homepage.slug })} />
    }

    if (homepage?.type === 'page') {
      return <RenderPage page={homepage.page} canonicalPath="/" />
    }
  }

  // Existing behavior for all non-root routes and the unassigned homepage.
  const decodedSlug = decodeURIComponent(categorySlug ?? 'home')

  // Redirect the old category URL when this category is assigned as the homepage.
  if (categorySlug) {
    const homepage = await queryHomepageTarget()

    if (homepage?.type === 'category' && homepage.slug === decodedSlug) {
      permanentRedirect('/')
    }
  }

  const category = await queryCategoryBySlug({ slug: decodedSlug })
  if (category) {
    return <CategoryPage params={Promise.resolve({ slug: decodedSlug })} />
  }

  let page: RequiredDataFromCollectionSlug<'pages'> | null = await queryPageBySlug({
    slug: decodedSlug,
  })

  if (!page && decodedSlug === 'home') {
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
  const { categorySlug } = await params

  // Metadata for the assigned homepage must use / as its canonical URL.
  if (!categorySlug) {
    const homepage = await queryHomepageTarget()

    if (homepage?.type === 'category') {
      const metadata = await generateCategoryMetadata({
        params: Promise.resolve({ slug: homepage.slug }),
      })
      return withRootCanonical(metadata)
    }

    if (homepage?.type === 'page') {
      return withRootCanonical(await generateMeta({ doc: homepage.page }))
    }
  }

  const decodedSlug = decodeURIComponent(categorySlug ?? 'home')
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
    where: draft
      ? {
          slug: { equals: slug },
        }
      : {
          and: [
            { slug: { equals: slug } },
            { _status: { equals: 'published' } },
          ],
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