import type { CollectionAfterChangeHook } from 'payload'
import type { FormSubmission } from '@/payload-types'

export const assignFormUploadsToFolder: CollectionAfterChangeHook<FormSubmission> =
  async ({ doc, operation, req }) => {
    if (operation !== 'create') return doc

    const mediaIDs = new Set<string>()

    for (const group of doc.submissionUploads ?? []) {
      for (const upload of group.value ?? []) {
        if (upload.relationTo !== 'media') continue

        const value = upload.value
        const mediaID = typeof value === 'string' ? value : value?.id

        if (mediaID != null) mediaIDs.add(String(mediaID))
      }
    }

    if (mediaIDs.size === 0) return doc

    try {
      const existing = await req.payload.find({
        collection: 'folders',
        where: { name: { equals: 'forms' } },
        limit: 100,
        depth: 0,
        overrideAccess: true,
        req,
      })

      let folder = existing.docs.find((candidate) => candidate._h_folders == null)

      if (!folder) {
        folder = await req.payload.create({
          collection: 'folders',
          data: { name: 'forms' },
          overrideAccess: true,
          req,
        })
      }

      for (const mediaID of mediaIDs) {
        await req.payload.update({
          collection: 'media',
          id: mediaID,
          data: { _h_folders: folder.id },
          overrideAccess: true,
          req,
        })
      }
    } catch (error) {
      req.payload.logger.error({
        err: error,
        msg: 'Не удалось назначить загрузкам публичной формы папку forms',
      })
    }

    return doc
  }
