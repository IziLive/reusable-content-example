import type { PayloadRequest } from 'payload'

import { createMediaFileStore, type MediaFileStore } from './file-store'
import { getMediaStorageRoot } from './storage-root'

const allowedMimeTypes = new Set(['image/png', 'image/jpeg', 'image/webp'])
const maxWatermarkAssetBytes = 5 * 1024 * 1024

type WatermarkAssetDocument = {
  filename?: string | null
  mimeType?: string | null
  filesize?: number | null
  prefix?: string | null
  _objectKey?: string | null
}

export type LoadPrivateWatermarkAssetOptions = {
  req: PayloadRequest
  id: number | string
  root?: string
  store?: MediaFileStore
}

/**
 * Loads a private watermark asset through Payload's authenticated local API.
 * The request context is forwarded and access control is explicitly enabled.
 * Never accept a filename or storage key from the client.
 */
export async function loadPrivateWatermarkAssetBuffer(
  options: LoadPrivateWatermarkAssetOptions,
): Promise<Buffer> {
  const { req, id } = options
  if (!req.user) {
    throw new Error('Authentication is required to load a watermark asset')
  }

  const asset = (await req.payload.findByID({
    collection: 'watermark-assets',
    id,
    depth: 0,
    overrideAccess: false,
    req,
    showHiddenFields: true,
  })) as WatermarkAssetDocument

  const filename = asset.filename
  const mimeType = asset.mimeType
  if (
    typeof filename !== 'string' ||
    filename.length === 0 ||
    filename.includes('/') ||
    filename.includes('\\') ||
    filename === '.' ||
    filename === '..'
  ) {
    throw new Error('Watermark asset has an invalid filename')
  }
  if (!mimeType || !allowedMimeTypes.has(mimeType)) {
    throw new Error('Watermark asset must be a PNG, JPEG or WebP image')
  }
  if (
    typeof asset.filesize === 'number' &&
    (!Number.isSafeInteger(asset.filesize) || asset.filesize <= 0 || asset.filesize > maxWatermarkAssetBytes)
  ) {
    throw new Error('Watermark asset exceeds the allowed file size')
  }

  const objectKey = asset._objectKey
  if (
    typeof objectKey !== 'string' ||
    objectKey.length === 0 ||
    objectKey.includes('/') ||
    objectKey.includes('\\') ||
    objectKey === '.' ||
    objectKey === '..'
  ) {
    throw new Error('Watermark asset has an invalid object key')
  }

  const prefix = asset.prefix ?? ''
  if (
    typeof prefix !== 'string' ||
    prefix.includes('\\') ||
    (prefix.length > 0 &&
      prefix.split('/').some((segment) =>
        segment.length === 0 || segment === '.' || segment === '..'
      ))
  ) {
    throw new Error('Watermark asset has an invalid prefix')
  }

  const store = options.store ?? createMediaFileStore(options.root ?? getMediaStorageRoot())
  const storageKey = [
    'watermarks',
    'images',
    ...(prefix ? prefix.split('/') : []),
    objectKey,
    filename,
  ].join('/')
  const buffer = await store.readFile(storageKey)
  if (buffer.length === 0 || buffer.length > maxWatermarkAssetBytes) {
    throw new Error('Watermark asset is empty or exceeds the allowed file size')
  }

  return buffer
}
