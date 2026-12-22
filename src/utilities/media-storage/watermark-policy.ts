import type { PayloadRequest } from 'payload'

import { loadPrivateWatermarkAssetBuffer } from './private-watermark-asset'
import {
  resolveMediaWatermarkConfig,
  type MediaWatermarkMode,
  type MediaWatermarkSettings,
} from './watermark-config'
import type { MediaFileStore } from './file-store'

export type WatermarkAssetRelationship =
  | string
  | number
  | { id?: string | number | null }
  | null
  | undefined

export type ResolveMediaWatermarkForRequestOptions = {
  req: PayloadRequest
  mode?: MediaWatermarkMode | null
  settings?: (MediaWatermarkSettings & { image?: WatermarkAssetRelationship }) | null
  root?: string
  store?: MediaFileStore
}

/**
 * Resolves a Media record's watermark policy using an authenticated request.
 * Private logo bytes are loaded only when the effective policy is enabled
 * and the configured watermark type is "image".
 */
export async function resolveMediaWatermarkForRequest(
  options: ResolveMediaWatermarkForRequestOptions,
) {
  const mode = options.mode ?? 'inherit'
  const settings = options.settings ?? {}

  if (mode === 'disable' || (mode === 'inherit' && settings.enabled !== true)) {
    return undefined
  }

  if (settings.type !== 'image') {
    return resolveMediaWatermarkConfig({ mode, settings })
  }

  const relationship = settings.image
  const assetId = typeof relationship === 'string' || typeof relationship === 'number'
    ? relationship
    : relationship && typeof relationship === 'object'
      ? relationship.id
      : undefined

  if (assetId === undefined || assetId === null || assetId === '') {
    throw new Error('An image watermark asset must be selected in Media settings')
  }

  const imageBuffer = await loadPrivateWatermarkAssetBuffer({
    req: options.req,
    id: assetId,
    ...(options.root ? { root: options.root } : {}),
    ...(options.store ? { store: options.store } : {}),
  })

  return resolveMediaWatermarkConfig({ mode, settings, imageBuffer })
}
