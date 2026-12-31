import type { Metadata } from 'next'

import type { Media, Page, Config } from '../payload-types'

import { getServerSideURL } from './getURL'

const getImageURL = (image?: Media | Config['db']['defaultIDType'] | null) => {
  const serverUrl = getServerSideURL()

  if (image && typeof image === 'object' && 'url' in image) {
    const ogUrl = image.variants?.og?.url

    return ogUrl ? serverUrl + ogUrl : serverUrl + image.url
  }

  return undefined
}

const getCanonicalPath = (doc: Partial<Page> | null): string => {
  const slug = typeof doc?.slug === 'string' ? doc.slug : ''
  if (!slug || slug === 'home') return '/'

  const categories = doc?.listing?.categories
  const firstCategory = Array.isArray(categories) ? categories[0] : null
  if (firstCategory && typeof firstCategory === 'object' && 'slug' in firstCategory) {
    const categorySlug = (firstCategory as { slug?: unknown }).slug
    if (typeof categorySlug === 'string' && categorySlug.length > 0) {
      return `/${encodeURIComponent(categorySlug)}/${encodeURIComponent(slug)}`
    }
  }

  return `/${encodeURIComponent(slug)}`
}

export const getOpenGraphData = (doc: Partial<Page> | null) => {
  const ogImage = getImageURL(doc?.meta?.image)

  const metaTitle = doc?.meta?.title?.trim()
  const title = metaTitle
    ? metaTitle.endsWith('| IziLive')
      ? metaTitle
      : `${metaTitle} | IziLive`
    : 'IziLive'

  const path = getCanonicalPath(doc)

  return {
    description: doc?.meta?.description || '',
    image: ogImage,
    title,
    url: new URL(path, getServerSideURL()).toString(),
  }
}

export const generateMeta = async (args: { doc: Partial<Page> | null }): Promise<Metadata> => {
  const { doc } = args
  const { title } = getOpenGraphData(doc)

  return {
    description: doc?.meta?.description,
    title,
    alternates: { canonical: getCanonicalPath(doc) },
    openGraph: null,
    twitter: null,
  }
}
