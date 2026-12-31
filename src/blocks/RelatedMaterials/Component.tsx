import React from 'react'
import Link from 'next/link'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { Media } from '@/components/Media'
import type { Media as MediaType } from '@/payload-types'

interface RelatedMaterial {
  id: string | number
  title?: string | null
  slug?: string | null
  listing?: {
    excerpt?: string | null
    cardImage?: MediaType | string | number | null
    categories?: Array<string | number | { id?: string | number; slug?: string } | null> | null
  } | null
  meta?: {
    description?: string | null
  } | null
}

type RelationshipValue =
  | string
  | number
  | { id?: string | number | null }
  | null
  | undefined

interface RelatedMaterialsBlockProps {
  title?: string | null
  limit?: number | null
  showImage?: boolean | null
  showDescription?: boolean | null
  manualPages?: RelationshipValue[] | null
  currentPageId?: string | number
  currentPageCategories?: RelationshipValue[] | null
  disableInnerContainer?: boolean
  relatedMaterialsMaxColumns?: 2
}

const getRelationshipID = (value: RelationshipValue): string | null => {
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (value && typeof value === 'object' && value.id != null) return String(value.id)
  return null
}

export const RelatedMaterialsBlock: React.FC<RelatedMaterialsBlockProps> = async ({
  title = 'Похожие материалы',
  limit = 4,
  showImage = true,
  showDescription = true,
  manualPages,
  currentPageId,
  currentPageCategories,
  disableInnerContainer = false,
  relatedMaterialsMaxColumns,
}) => {
  const maxItems = Math.min(12, Math.max(1, Number(limit) || 4))
  const excludedID = currentPageId == null ? null : String(currentPageId)
  const manualIDs = Array.from(
    new Set((manualPages || []).map(getRelationshipID).filter((id): id is string => Boolean(id))),
  ).filter((id) => id !== excludedID)

  const payload = await getPayload({ config: configPromise })
  const manualDocs = manualIDs.length
    ? await payload.find({
        collection: 'pages',
        depth: 1,
        draft: false,
        limit: maxItems,
        pagination: false,
        overrideAccess: false,
        where: {
          and: [
            { id: { in: manualIDs } },
            { _status: { equals: 'published' } },
          ],
        },
      })
    : { docs: [] as RelatedMaterial[] }

  const manualByID = new Map<string, RelatedMaterial>()
  for (const doc of manualDocs.docs) {
    manualByID.set(String(doc.id), doc as RelatedMaterial)
  }
  const selected = manualIDs
    .map((id) => manualByID.get(id))
    .filter((doc): doc is RelatedMaterial => Boolean(doc))
    .slice(0, maxItems)

  const remaining = maxItems - selected.length
  const categoryIDs = Array.from(
    new Set((currentPageCategories || []).map(getRelationshipID).filter((id): id is string => Boolean(id))),
  )

  if (remaining > 0 && categoryIDs.length > 0) {
    const automatic = await payload.find({
      collection: 'pages',
      depth: 1,
      draft: false,
      limit: remaining + selected.length,
      pagination: false,
      overrideAccess: false,
      sort: '-publishedAt',
      where: {
        and: [
          { _status: { equals: 'published' } },
          ...(excludedID ? [{ id: { not_equals: excludedID } }] : []),
          { 'listing.categories': { in: categoryIDs } },
        ],
      },
    })

    const existingIDs = new Set(selected.map((doc) => String(doc.id)))
    for (const doc of automatic.docs as RelatedMaterial[]) {
      const id = String(doc.id)
      if (!existingIDs.has(id) && selected.length < maxItems) {
        selected.push(doc)
        existingIDs.add(id)
      }
    }
  }

  if (!selected.length) return null

  const sectionClassName = [
    disableInnerContainer ? 'related-materials' : 'container related-materials',
    relatedMaterialsMaxColumns === 2 ? 'related-materials--max-two' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <section className={sectionClassName}>
      {title ? <h2 className="related-materials__heading">{title}</h2> : null}
      <div className="related-materials__grid">
        {selected.map((material) => {
          if (!material.slug) return null
          const image = material.listing?.cardImage
          const description =
            material.listing?.excerpt || material.meta?.description || ''
          const firstCategory = material.listing?.categories?.[0]
          const categorySlug =
            firstCategory && typeof firstCategory === 'object' && 'slug' in firstCategory &&
            typeof firstCategory.slug === 'string'
              ? firstCategory.slug
              : null
          const href = categorySlug
            ? `/${encodeURIComponent(categorySlug)}/${encodeURIComponent(material.slug)}`
            : `/${encodeURIComponent(material.slug)}`

          return (
            <article className="related-materials__card" key={material.id}>
              <Link className="related-materials__link" href={href}>
                {showImage && image && typeof image === 'object' ? (
                  <div className="related-materials__image-frame">
                    <Media
                      resource={image}
                      fill
                      imgClassName="related-materials__image"
                    />
                  </div>
                ) : null}
                <div className="related-materials__body">
                  <h3 className="related-materials__title">{material.title}</h3>
                  {showDescription && description ? (
                    <p className="related-materials__description">{description}</p>
                  ) : null}
                </div>
              </Link>
            </article>
          )
        })}
      </div>
    </section>
  )
}
