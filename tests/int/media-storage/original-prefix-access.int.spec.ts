// @vitest-environment node

import { describe, expect, it, vi } from 'vitest'

import { resolveUploadDocument } from '../../../node_modules/payload/dist/uploads/transformers/resolveUploadDocument.js'

describe('Payload original media prefix lookup', () => {
  it('matches a file by the original representation prefix', async () => {
    const document = {
      id: 'media-1',
      filename: 'processed.webp',
      prefix: 'processed/2026/12',
      original: {
        filename: '12.jpg',
        prefix: 'originals/2026/12',
      },
      variants: {
        thumbnail: {
          filename: 'thumbnail.webp',
          prefix: 'processed/2026/12',
        },
      },
    }
    const findOne = vi.fn().mockResolvedValue(document)
    const collection = {
      config: {
        slug: 'media',
        upload: {
          variants: [{ name: 'thumbnail' }],
        },
      },
    }

    const result = await resolveUploadDocument({
      collection: collection as never,
      filename: '12.jpg',
      prefix: 'originals/2026/12',
      req: {
        payload: {
          db: { findOne },
        },
      } as never,
    })

    expect(result).toBe(document)
    expect(findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          and: [
            {
              or: [
                { filename: { equals: '12.jpg' } },
                { 'original.filename': { equals: '12.jpg' } },
                { 'variants.thumbnail.filename': { equals: '12.jpg' } },
              ],
            },
            {
              or: [
                { prefix: { equals: 'originals/2026/12' } },
                { 'original.prefix': { equals: 'originals/2026/12' } },
                { 'variants.thumbnail.prefix': { equals: 'originals/2026/12' } },
              ],
            },
          ],
        },
      }),
    )
  })
})
