import { NextResponse, type NextRequest } from 'next/server'

const configuredAdminPath = process.env.PAYLOAD_ADMIN_PATH?.trim()
const secretAdminPath = configuredAdminPath
  ? `/${configuredAdminPath.replace(/^\/+|\/+$/g, '')}`
  : null

export function proxy(request: NextRequest) {
  // Keep the standard route available in local development when no secret is configured.
  if (!secretAdminPath) {
    return NextResponse.next()
  }

  const pathname = request.nextUrl.pathname

  // The secret path has its own generated Next.js route. Do not rewrite it to /admin.
  // The legacy route stays inaccessible.
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return new NextResponse('Not Found', { status: 404 })
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/:path*'],
}
