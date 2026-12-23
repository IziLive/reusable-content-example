import type {
  Endpoint,
  PayloadRequest,
  TypeWithID,
} from 'payload'

import { canAccessAdmin, UnauthorizedError } from 'payload'

type MediaOriginalDocument = TypeWithID & {
  original?: {
    filename?: string | null
    mimeType?: string | null
    prefix?: string | null
  } | null
}

type UploadHandler = (
  req: PayloadRequest,
  args: {
    doc: TypeWithID
    headers?: Headers
    params: {
      collection: string
      filename: string
      isOriginal?: boolean
      operation?: 'read' | 'transform'
      prefix?: string
      uploadReference?: unknown
    }
  },
) => Promise<Response | void> | Response | void

const mediaIdPattern = /^[a-f\d]{24}$/i

export const mediaAdminOriginalEndpoint: Endpoint = {
  path: '/admin-original/:id',
  method: 'get',
  disableAuth: false,
  handler: handleMediaAdminOriginal,
}

export async function handleMediaAdminOriginal(req: PayloadRequest): Promise<Response> {
  if (!req.user) {
    return createPrivateResponse(401)
  }

  try {
    await canAccessAdmin({ req })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return createPrivateResponse(403)
    }

    req.payload.logger.error({
      err: error,
      msg: 'Unable to verify Payload Admin access for the Media original endpoint',
    })
    return createPrivateResponse(500)
  }

  const id = req.routeParams?.id
  if (typeof id !== 'string' || !mediaIdPattern.test(id)) {
    return createPrivateResponse(404)
  }

  let document: MediaOriginalDocument | null
  try {
    document = await req.payload.findByID({
      collection: 'media',
      depth: 0,
      id,
      overrideAccess: false,
      req,
      showHiddenFields: true,
    }) as MediaOriginalDocument | null
  } catch (error) {
    req.payload.logger.error({
      err: error,
      msg: 'Unable to resolve Media document for the Admin original endpoint',
    })
    return createPrivateResponse(500)
  }

  if (!document) {
    return createPrivateResponse(404)
  }

  const original = document.original
  if (
    !original ||
    typeof original.filename !== 'string' ||
    original.filename.length === 0
  ) {
    return createPrivateResponse(404)
  }

  const upload = req.payload.collections.media?.config.upload
  const handlers = upload && typeof upload === 'object'
    ? upload.handlers
    : undefined

  if (!handlers?.length) {
    return createPrivateResponse(404)
  }

  try {
    for (const handler of handlers as UploadHandler[]) {
      const result = await handler(req, {
        doc: document,
        headers: new Headers(),
        params: {
          collection: 'media',
          filename: original.filename,
          isOriginal: true,
          operation: 'read',
          ...(typeof original.prefix === 'string' ? { prefix: original.prefix } : {}),
        },
      })

      if (result instanceof Response) {
        return withPrivateHeaders(result)
      }
    }
  } catch (error) {
    req.payload.logger.error({
      err: error,
      msg: 'Unable to read a Media original through the storage adapter',
    })
    return createPrivateResponse(500)
  }

  return createPrivateResponse(404)
}

function createPrivateResponse(status: number): Response {
  return withPrivateHeaders(new Response(null, { status }))
}

function withPrivateHeaders(response: Response): Response {
  const headers = new Headers(response.headers)
  headers.set('Cache-Control', 'private, no-store')
  headers.set('X-Content-Type-Options', 'nosniff')

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}
