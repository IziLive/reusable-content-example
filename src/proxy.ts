import { NextResponse, type NextRequest } from 'next/server'

export function proxy(request: NextRequest) {
  // In local development, keep the standard /admin path unless a secret path is configured.
  if (!process.env.PAYLOAD_ADMIN_PATH) {
    return NextResponse.next()
  }

  // The secret URL is rewritten internally to the generated Payload route.
  // Direct requests to the old public /admin path are rejected.
  return new NextResponse('Not Found', { status: 404 })
}

export const config = {
  matcher: ['/admin/:path*'],
}
