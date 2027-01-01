import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { draftMode } from 'next/headers'
import configPromise from '@payload-config'
import { getPayload } from 'payload'

import RenderPage from '../../[slug]/renderPage'
import { generateMeta } from '@/utilities/generateMeta'

type Args = {
  params: Promise<{
    categorySlug: string
    slug: string
  }>
}

type CategoryRelation = string | number | { id?: string | number; slug?: string } | null

const getRelations = (value: unknown): CategoryRelation[] =>
  Array.isArray(value) ? value as CategoryRelation[] : []

const getPrimaryCategorySlug = (relations: CategoryRelation[]): string | null => {
  const first = relations[0]
  if (!first || typeof first !== 'object' || !('slug' in first)) return null
  return typeof first.slug === 'string' && first.slug.length > 0 ? first.slug : null
}

async function findPage(slug: string) {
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
      ? { slug: { equals: slug } }
      : {
          and: [
            { slug: { equals: slug } },
            { _status: { equals: 'published' } },
          ],
        },
  })
  return result.docs[0] || null
}

async function findCategory(slug: string) {
  const payload = await getPayload({ config: configPromise })
  const result = await payload.find({
    collection: 'categories',
    depth: 0,
    limit: 1,
    pagination: false,
    overrideAccess: false,
    where: { slug: { equals: slug } },
  })
  return result.docs[0] || null
}

export default async function CategoryMaterialPage({ params }: Args) {
  const { categorySlug: rawCategorySlug, slug: rawSlug } = await params
  const categorySlug = decodeURIComponent(rawCategorySlug)
  const slug = decodeURIComponent(rawSlug)
  const category = await findCategory(categorySlug)
  if (!category) notFound()

  const page = await findPage(slug)
  if (!page) notFound()

  const relations = getRelations(page.listing?.categories)
  const belongsToCategory = relations.some((relation) => {
    if (relation && typeof relation === 'object') {
      return String(relation.id) === String(category.id)
    }
    return String(relation) === String(category.id)
  })
  if (!belongsToCategory) notFound()

  const primaryCategorySlug = getPrimaryCategorySlug(relations)
  if (primaryCategorySlug && primaryCategorySlug !== categorySlug) {
    permanentRedirect(`/${encodeURIComponent(primaryCategorySlug)}/${encodeURIComponent(slug)}`)
  }

  return (
    <RenderPage
      page={page}
      canonicalPath={`/${encodeURIComponent(categorySlug)}/${encodeURIComponent(slug)}`}
    />
  )
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const { slug } = await params
  const page = await findPage(decodeURIComponent(slug))
  return generateMeta({ doc: page })
}
