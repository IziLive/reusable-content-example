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

export const getOpenGraphData = (doc: Partial<Page> | null) => {
  const ogImage = getImageURL(doc?.meta?.image)

  const metaTitle = doc?.meta?.title?.trim()
  const title = metaTitle
    ? metaTitle.endsWith('| IziLive')
      ? metaTitle
      : `${metaTitle} | IziLive`
    : 'IziLive'

  const path = Array.isArray(doc?.slug) ? doc.slug.join('/') : '/'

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
    openGraph: null,
    twitter: null,
  }
}
