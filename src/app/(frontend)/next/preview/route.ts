import type { CollectionSlug, PayloadRequest } from 'payload'
import { getPayload } from 'payload'

import { cookies, draftMode } from 'next/headers'
import { createLivePreviewCookieValue } from '@/utilities/livePreviewAccess'
import { redirect } from 'next/navigation'
import { NextRequest } from 'next/server'

import configPromise from '@payload-config'

export async function GET(req: NextRequest): Promise<Response> {
  const payload = await getPayload({ config: configPromise })

  const { searchParams } = new URL(req.url)

  const path = searchParams.get('path')
  const collection = searchParams.get('collection') as CollectionSlug
  const slug = searchParams.get('slug')
  const previewSecret = searchParams.get('previewSecret')

  if (previewSecret !== process.env.PREVIEW_SECRET) {
    return new Response('You are not allowed to preview this page', { status: 403 })
  }

  if (!path || !collection || !slug) {
    return new Response('Insufficient search params', { status: 404 })
  }

  if (!path.startsWith('/')) {
    return new Response('This endpoint can only be used for relative previews', { status: 500 })
  }

  let user

  try {
    user = await payload.auth({
      req: req as unknown as PayloadRequest,
      headers: req.headers,
    })
  } catch (error) {
    payload.logger.error({ err: error }, 'Error verifying token for live preview')
    return new Response('You are not allowed to preview this page', { status: 403 })
  }

  const draft = await draftMode()

  if (!user) {
    draft.disable()
    return new Response('You are not allowed to preview this page', { status: 403 })
  }

  // You can add additional checks here to see if the user is allowed to preview this page

  const cookieStore = await cookies()
  cookieStore.set('payload_live_preview', createLivePreviewCookieValue(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 30 * 60,
  })

  draft.enable()

  let previewPath = path
  if (collection === 'pages') {
    const decodedSlug = decodeURIComponent(slug)
    const pageResult = await payload.find({
      collection: 'pages',
      depth: 2,
      draft: true,
      limit: 1,
      pagination: false,
      overrideAccess: true,
      where: { slug: { equals: decodedSlug } },
    })
    const page = pageResult.docs[0]
    const firstCategory = page?.listing?.categories?.[0]
    const categorySlug =
      firstCategory && typeof firstCategory === 'object' && 'slug' in firstCategory &&
      typeof firstCategory.slug === 'string'
        ? firstCategory.slug
        : null

    if (categorySlug && decodedSlug !== 'home') {
      previewPath = `/${encodeURIComponent(categorySlug)}/${encodeURIComponent(decodedSlug)}`
    }
  }

  redirect(previewPath)
}
