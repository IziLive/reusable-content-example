'use client'

import { useDocumentInfo } from '@payloadcms/ui'

export const MediaOriginalLink = () => {
  const { id, collectionSlug } = useDocumentInfo()

  if (collectionSlug !== 'media' || !id) {
    return null
  }

  return (
    <a
      href={`/api/media/admin-original/${encodeURIComponent(String(id))}`}
      target="_blank"
      rel="noopener noreferrer"
    >
      Original
    </a>
  )
}
