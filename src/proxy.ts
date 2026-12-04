import { NextResponse, type NextRequest } from 'next/server'

const configuredAdminPath = process.env.PAYLOAD_ADMIN_PATH?.trim()
const secretAdminPath = configuredAdminPath
  ? `/${configuredAdminPath.replace(/^\/+|\/+$/g, '')}`
  : null

export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname

  // Keep the standard route available in local development when no secret is configured.
  if (!secretAdminPath) {
    return NextResponse.next()
  }

  // Never expose the generated filesystem route directly.
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return new NextResponse('Not Found', { status: 404 })
  }

  // Rewrite the private URL internally to Payload's generated /admin filesystem route.
  if (pathname === secretAdminPath || pathname.startsWith(`${secretAdminPath}/`)) {
    const rewrittenURL = request.nextUrl.clone()
    rewrittenURL.pathname = `/admin${pathname.slice(secretAdminPath.length)}`

    return NextResponse.rewrite(rewrittenURL)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/:path*'],
}
