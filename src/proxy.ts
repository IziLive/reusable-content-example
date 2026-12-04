import { NextResponse, type NextRequest } from 'next/server'

export function proxy(request: NextRequest) {
  // In local development, keep the standard /admin path unless a secret path is configured.
  if (!process.env.PAYLOAD_ADMIN_PATH) {
    return NextResponse.next()
  }

  // Reject direct requests to the old public route. The secret URL is rewritten
  // internally to the generated Payload route after this proxy runs.
  const pathname = request.nextUrl.pathname
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return new NextResponse('Not Found', { status: 404 })
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/admin/:path*'],
}
