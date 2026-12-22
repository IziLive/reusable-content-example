import type { PayloadRequest } from 'payload'

import { loadPrivateWatermarkAssetBuffer } from './private-watermark-asset'
import {
  resolveMediaWatermarkConfig,
  type MediaWatermarkMode,
  type MediaWatermarkSettings,
} from './watermark-config'

type WatermarkAssetRelationship = string | number | { id?: string | number | null } | null | undefined

type PayloadWatermarkSettings = MediaWatermarkSettings & {
  image?: WatermarkAssetRelationship
}

type RequestCache = {
  settings?: Promise<PayloadWatermarkSettings>
  assets: Map<string, Promise<Buffer>>
}

export type PayloadMediaWatermarkResolverOptions = {
  loadSettings?: (req: PayloadRequest) => Promise<PayloadWatermarkSettings>
  loadImageAsset?: (req: PayloadRequest, id: string | number) => Promise<Buffer>
}

/**
 * Creates a resolver whose settings and private asset reads are memoized only
 * for the lifetime of the Payload request. No settings or private bytes are
 * shared between requests.
 */
export function createPayloadMediaWatermarkResolver(
  options: PayloadMediaWatermarkResolverOptions = {},
) {
  const requestCaches = new WeakMap<PayloadRequest, RequestCache>()

  const loadSettings = options.loadSettings ?? (async (req: PayloadRequest) => {
    const global = await req.payload.findGlobal({
      slug: 'media-settings',
      depth: 0,
      overrideAccess: false,
      req,
    })
    return (global as { watermark?: PayloadWatermarkSettings }).watermark ?? {}
  })

  const loadImageAsset = options.loadImageAsset ?? (async (
    req: PayloadRequest,
    id: string | number,
  ) => loadPrivateWatermarkAssetBuffer({ req, id }))

  function getCache(req: PayloadRequest): RequestCache {
    let cache = requestCaches.get(req)
    if (!cache) {
      cache = { assets: new Map() }
      requestCaches.set(req, cache)
    }
    return cache
  }

  async function getSettings(req: PayloadRequest, cache: RequestCache) {
    if (!cache.settings) {
      cache.settings = loadSettings(req).catch((error: unknown) => {
        cache.settings = undefined
        throw error
      })
    }
    return cache.settings
  }

  async function getAsset(
    req: PayloadRequest,
    cache: RequestCache,
    id: string | number,
  ) {
    const key = String(id)
    let asset = cache.assets.get(key)
    if (!asset) {
      asset = loadImageAsset(req, id).catch((error: unknown) => {
        cache.assets.delete(key)
        throw error
      })
      cache.assets.set(key, asset)
    }
    return asset
  }

  return async ({
    doc,
    req,
  }: {
    collectionSlug: string
    doc: Readonly<Record<string, unknown>>
    req: PayloadRequest
  }) => {
    const mode = (doc.watermarkMode as MediaWatermarkMode | null | undefined) ?? 'inherit'
    if (mode === 'disable') return undefined

    const cache = getCache(req)
    const settings = await getSettings(req, cache)

    if (mode === 'inherit' && settings.enabled !== true) return undefined

    let imageBuffer: Buffer | undefined
    if (settings.type === 'image') {
      const relationship = settings.image
      const assetId =
        typeof relationship === 'string' || typeof relationship === 'number'
          ? relationship
          : relationship && typeof relationship === 'object'
            ? relationship.id
            : undefined

      if (assetId === undefined || assetId === null || assetId === '') {
        throw new Error('An image watermark asset must be selected in Media settings')
      }

      imageBuffer = await getAsset(req, cache, assetId)
    }

    return resolveMediaWatermarkConfig({ mode, settings, imageBuffer })
  }
}
