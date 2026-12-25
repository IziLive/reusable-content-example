import { Readable } from 'node:stream'

import type { Adapter, GeneratedAdapter } from '@payloadcms/plugin-cloud-storage/types'
import { canAccessAdmin, UnauthorizedError, type PayloadRequest } from 'payload'

import { createMediaFileStore, type MediaFileStore } from './file-store'

type InternalMediaDoc = {
  _objectKey?: string
  filename?: string
  prefix?: string
  mimeType?: string
  original?: {
    filename?: string
    _objectKey?: string
    prefix?: string
    mimeType?: string
  } | null
  variants?: Record<
    string,
    | {
        filename?: string
        _objectKey?: string
        prefix?: string
        mimeType?: string
      }
    | null
    | undefined
  >
}

export type LocalMediaStorageAdapterOptions = {
  root?: string
  legacyRoot?: string
  useCompositePrefixes?: boolean
}

export type LocalMediaStorageGeneratedAdapter = GeneratedAdapter
export type LocalMediaStorageAdapter = Adapter

/**
 * Local filesystem adapter for @payloadcms/plugin-cloud-storage beta.10.
 *
 * The plugin resolves storageFilePath before calling upload/delete/copy methods.
 * This adapter deliberately treats those values as complete storage-relative keys.
 */
export function createLocalMediaStorageAdapter(
  options: LocalMediaStorageAdapterOptions = {},
): LocalMediaStorageAdapter {
  const store = createMediaFileStore(options.root)
  const legacyStore = options.legacyRoot ? createMediaFileStore(options.legacyRoot) : undefined
  const useCompositePrefixes = options.useCompositePrefixes ?? false

  return ({ collection, prefix = '' }) => ({
    name: 'local-media-storage',

    copyFile: async ({ from, to }) => {
      await store.copyFile(from, to)
    },

    deleteFile: async ({ storageFilePath }) => {
      await store.deleteFile(storageFilePath)
    },

    handleDelete: async ({ storageFilePath }) => {
      await store.deleteFile(storageFilePath)
    },

    handleUpload: async ({ file, storageFilePath }) => {
      await store.writeFile(storageFilePath, file.buffer)
    },

    staticHandler: async (req, { doc, headers: incomingHeaders, params }) => {
      if (params.uploadReference) {
        return new Response(null, { status: 404 })
      }

      let resolvedDoc = doc as InternalMediaDoc | undefined
      if (!resolvedDoc) {
        const uploadConfig = collection.upload as
          | { variants?: Array<{ name: string }> }
          | boolean
          | undefined
        const configuredVariants =
          uploadConfig && typeof uploadConfig === 'object' && Array.isArray(uploadConfig.variants)
            ? uploadConfig.variants
            : []
        const matchingFiles = await req.payload.find({
          collection: collection.slug as never,
          depth: 0,
          draft: true,
          limit: 1,
          overrideAccess: false,
          pagination: false,
          req,
          showHiddenFields: true,
          where: {
            or: [
              {
                filename: { equals: params.filename },
                ...(params.prefix ? { prefix: { equals: params.prefix } } : {}),
              },
              {
                'original.filename': { equals: params.filename },
                ...(params.prefix ? { 'original.prefix': { equals: params.prefix } } : {}),
              },
              ...configuredVariants.map((variant) => ({
                [`variants.${variant.name}.filename`]: { equals: params.filename },
                ...(params.prefix
                  ? { [`variants.${variant.name}.prefix`]: { equals: params.prefix } }
                  : {}),
              })),
            ],
          },
        })
        resolvedDoc = matchingFiles.docs[0] as unknown as InternalMediaDoc | undefined
      }

      if (!resolvedDoc) return new Response(null, { status: 404 })

      const upload = resolvedDoc
      const representation = findRepresentation(upload, params.filename, params.isOriginal)
      if (!representation) {
        return new Response(null, { status: 404 })
      }

      const hasStoredOriginal = Boolean(upload.original?.filename)
      const representationObjectKey =
        representation._objectKey ?? (!hasStoredOriginal ? upload._objectKey : undefined)
      const representationPrefix = joinPrefix(
        representation.prefix ?? (!hasStoredOriginal ? upload.prefix : undefined),
        representationObjectKey,
      )
      // Older Media records predate the cloud adapter and have no storage coordinates.
      // Keep them readable from public/media until the explicitly deferred test-data cleanup.
      const isLegacyFile = Boolean(
        legacyStore &&
          !representation.prefix &&
          !representation._objectKey &&
          !upload.prefix &&
          !upload._objectKey,
      )
      const fileStore = isLegacyFile ? legacyStore! : store
      const storageKey = isLegacyFile
        ? validateFilename(params.filename)
        : joinPrefix(
            useCompositePrefixes ? joinPrefix(prefix, representationPrefix) : representationPrefix || prefix,
            validateFilename(params.filename),
          )

      const operation = params.operation ?? 'read'
      const isTransform = operation === 'transform'

      // Keep original files private, but allow authenticated Payload admins to
      // use the built-in Crop / Focal Point editor through the standard file URL.
      if (params.isOriginal && !isTransform) {
        if (!req.user) {
          return new Response(null, { status: 403 })
        }

        try {
          await canAccessAdmin({ req })
        } catch (error) {
          if (error instanceof UnauthorizedError) {
            return new Response(null, { status: 403 })
          }

          req.payload.logger.error({
            err: error,
            msg: 'Unable to verify Payload Admin access for a Media original request',
          })
          return new Response(null, { status: 500 })
        }
      }

      let metadata: Awaited<ReturnType<MediaFileStore['stat']>>
      try {
        metadata = await fileStore.stat(storageKey)
        if (!metadata.isFile()) return new Response(null, { status: 404 })
      } catch (error) {
        if (isMissingFile(error)) return new Response(null, { status: 404 })
        req.payload.logger.error({ err: error, storageKey, msg: 'Unable to read media file' })
        return new Response(null, { status: 500 })
      }

      const isHead = req.method === 'HEAD'
      const etag = `W/"${metadata.size.toString(16)}-${Math.trunc(metadata.mtimeMs).toString(16)}"`
      const contentType = representation.mimeType || mimeTypeFromFilename(params.filename)
      const responseHeaders = new Headers(incomingHeaders)
      responseHeaders.set('Content-Type', contentType)
      responseHeaders.set('Accept-Ranges', 'bytes')
      responseHeaders.set('Content-Length', String(metadata.size))
      responseHeaders.set('ETag', etag)
      responseHeaders.set('Last-Modified', metadata.mtime.toUTCString())
      responseHeaders.set('X-Content-Type-Options', 'nosniff')

      if (!isTransform && matchesIfNoneMatch(req.headers.get('if-none-match'), etag)) {
        responseHeaders.delete('Content-Length')
        return new Response(null, { status: 304, headers: responseHeaders })
      }

      // Range is defined for GET. HEAD returns the headers for the complete
      // representation and never opens a file stream.
      const rangeHeader = isTransform || isHead ? null : req.headers.get('range')
      const ifRange = req.headers.get('if-range')
      const rangeAllowed = !ifRange || matchesIfRange(ifRange, etag, metadata.mtime)
      const parsedRange = rangeHeader && rangeAllowed
        ? parseByteRange(rangeHeader, metadata.size)
        : undefined

      if (parsedRange?.kind === 'unsatisfiable') {
        responseHeaders.set('Content-Range', `bytes */${metadata.size}`)
        responseHeaders.delete('Content-Length')
        return new Response(null, { status: 416, headers: responseHeaders })
      }

      if (parsedRange?.kind === 'valid') {
        const [start, end] = parsedRange.range
        responseHeaders.set('Content-Range', `bytes ${start}-${end}/${metadata.size}`)
        responseHeaders.set('Content-Length', String(end - start + 1))
        if (isHead) return new Response(null, { status: 206, headers: responseHeaders })
        const stream = await fileStore.createReadStream(storageKey, { start, end })
        return new Response(Readable.toWeb(stream) as ReadableStream, { status: 206, headers: responseHeaders })
      }

      if (isHead) return new Response(null, { status: 200, headers: responseHeaders })

      const stream = await fileStore.createReadStream(storageKey)
      return new Response(Readable.toWeb(stream) as ReadableStream, { status: 200, headers: responseHeaders })
    },
  }) satisfies GeneratedAdapter
}

function findRepresentation(
  doc: InternalMediaDoc,
  filename: string,
  isOriginal?: boolean,
): InternalMediaDoc | NonNullable<InternalMediaDoc['original']> | NonNullable<
  NonNullable<InternalMediaDoc['variants']>[string]
> | undefined {
  if (isOriginal) {
    return doc.original?.filename === filename ? doc.original : undefined
  }
  if (doc.filename === filename) return doc
  return Object.values(doc.variants ?? {}).find((variant) => variant?.filename === filename) ?? undefined
}

/** Joins trusted Payload metadata as a POSIX storage key; rejects unsafe segments. */
function joinPrefix(...parts: Array<string | undefined>): string {
  const segments: string[] = []
  for (const part of parts) {
    if (!part) continue
    for (const segment of part.split('/')) {
      if (!segment || segment === '.' || segment === '..' || segment.includes('\\')) {
        throw new Error('Invalid media storage prefix')
      }
      segments.push(segment)
    }
  }
  return segments.join('/')
}

function validateFilename(filename: string): string {
  if (!filename || filename === '.' || filename === '..' || filename.includes('/') || filename.includes('\\')) {
    throw new Error('Invalid media filename')
  }
  return filename
}

type ParsedByteRange =
  | { kind: 'valid'; range: [number, number] }
  | { kind: 'unsatisfiable' }
  | { kind: 'ignore' }

function parseByteRange(header: string, size: number): ParsedByteRange {
  // This adapter currently serves one byte range. Unknown units, malformed
  // syntax and multi-range requests are ignored (the full representation is
  // returned); a syntactically valid but unsatisfiable range receives 416.
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!match || (!match[1] && !match[2])) return { kind: 'ignore' }
  if (size <= 0) return { kind: 'unsatisfiable' }

  let start: number
  let end: number
  if (!match[1]) {
    const suffixLength = Number(match[2])
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) return { kind: 'ignore' }
    start = Math.max(0, size - suffixLength)
    end = size - 1
  } else {
    start = Number(match[1])
    end = match[2] ? Number(match[2]) : size - 1
  }

  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start) {
    return { kind: 'ignore' }
  }
  if (start >= size) return { kind: 'unsatisfiable' }

  return { kind: 'valid', range: [start, Math.min(end, size - 1)] }
}

function matchesIfNoneMatch(header: string | null, etag: string): boolean {
  if (!header) return false
  if (header.trim() === '*') return true

  const target = etag.replace(/^W\//, '')
  return header.split(',').some((candidate) => candidate.trim().replace(/^W\//, '') === target)
}

function matchesIfRange(header: string, etag: string, modifiedAt: Date): boolean {
  const candidate = header.trim()

  // If-Range requires strong ETag comparison. This adapter emits weak ETags,
  // so an ETag validator cannot authorize a partial response.
  if (candidate.startsWith('"') || candidate.startsWith('W/')) return false

  const date = Date.parse(candidate)
  return Number.isFinite(date) && Math.floor(modifiedAt.getTime() / 1000) <= date / 1000
}

function mimeTypeFromFilename(filename: string): string {
  const extension = filename.split('.').pop()?.toLowerCase()
  const mimeTypes: Record<string, string> = {
    avif: 'image/avif',
    gif: 'image/gif',
    ico: 'image/x-icon',
    jpeg: 'image/jpeg',
    jpg: 'image/jpeg',
    png: 'image/png',
    svg: 'image/svg+xml',
    webp: 'image/webp',
  }
  return mimeTypes[extension ?? ''] ?? 'application/octet-stream'
}

function isMissingFile(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT'
}
