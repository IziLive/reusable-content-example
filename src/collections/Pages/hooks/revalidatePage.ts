import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, Payload } from 'payload'

import { revalidatePath, revalidateTag } from 'next/cache'

import type { Page } from '../../../payload-types'

type PagePathSource = Pick<Page, 'slug' | 'listing'> | null | undefined

const getPagePath = async (page: PagePathSource, payload: Payload): Promise<string> => {
  if (!page?.slug || page.slug === 'home') return '/'

  const firstCategory = page.listing?.categories?.[0]
  const categoryID =
    firstCategory && typeof firstCategory === 'object' && 'id' in firstCategory
      ? firstCategory.id
      : firstCategory

  if (typeof categoryID === 'string' || typeof categoryID === 'number') {
    const category = await payload.findByID({
      collection: 'categories',
      id: categoryID,
      depth: 0,
      overrideAccess: true,
    }).catch(() => null)

    if (category?.slug) {
      return `/${encodeURIComponent(category.slug)}/${encodeURIComponent(page.slug)}`
    }
  }

  return `/${encodeURIComponent(page.slug)}`
}

export const revalidatePage: CollectionAfterChangeHook<Page> = async ({
  doc,
  previousDoc,
  req: { payload, context },
}) => {
  if (!context.disableRevalidate) {
    if (doc._status === 'published') {
      const path = await getPagePath(doc, payload)
      payload.logger.info(`Revalidating page at path: ${path}`)
      revalidatePath(path, 'page')
    }

    if (previousDoc?._status === 'published') {
      const oldPath = await getPagePath(previousDoc, payload)
      revalidatePath(oldPath, 'page')
    }

    if (doc._status === 'published' || previousDoc?._status === 'published') {
      revalidateTag('pages-sitemap', 'max')
    }
  }

  return doc
}

export const revalidateDelete: CollectionAfterDeleteHook<Page> = async ({
  doc,
  req: { payload, context },
}) => {
  if (!context.disableRevalidate) {
    const path = await getPagePath(doc, payload)
    revalidatePath(path, 'page')
    revalidateTag('pages-sitemap', 'max')
  }

  return doc
}
