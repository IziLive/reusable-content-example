import { NextResponse, type NextRequest } from 'next/server'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { createMaintenanceResponse } from '@/utilities/maintenanceResponse'
import { hasValidLivePreviewCookie } from '@/utilities/livePreviewAccess'

const configuredAdminPath = process.env.PAYLOAD_ADMIN_PATH?.trim()
const secretAdminPath = configuredAdminPath
  ? `/${configuredAdminPath.replace(/^\/+|\/+$/g, '')}`
  : null

function isWithinPath(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`)
}

function shouldSkipMaintenanceCheck(pathname: string): boolean {
  if (
    pathname === '/api' ||
    pathname.startsWith('/api/') ||
    pathname === '/_next' ||
    pathname.startsWith('/_next/') ||
    pathname === '/media' ||
    pathname.startsWith('/media/') ||
    pathname === '/robots.txt' ||
    pathname === '/favicon.ico' ||
    pathname === '/favicon.svg' ||
    pathname === '/next/preview' ||
    pathname.startsWith('/next/preview/') ||
    pathname === '/next/exit-preview' ||
    pathname.startsWith('/next/exit-preview/') ||
    pathname === '/next/seed' ||
    pathname.startsWith('/next/seed/')
  ) {
    return true
  }

  // Keep the dynamic and generated XML sitemaps subject to the 503 response.
  if (
    pathname === '/pages-sitemap.xml' ||
    pathname === '/sitemap.xml' ||
    /^\/sitemap-\d+\.xml$/.test(pathname)
  ) {
    return false
  }

  // Public files with extensions (images, fonts, scripts, styles, documents)
  // do not need a database lookup.
  return /\.[a-z0-9]{1,12}$/i.test(pathname)
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname

  // Keep the standard route inaccessible when a secret admin path is configured.
  if (secretAdminPath) {
    if (isWithinPath(pathname, secretAdminPath)) {
      return NextResponse.next()
    }

    if (isWithinPath(pathname, '/admin')) {
      return new NextResponse('Not Found', { status: 404 })
    }
  } else {
    // Keep the standard local development admin route available.
    if (isWithinPath(pathname, '/admin')) {
      return NextResponse.next()
    }
  }

  if (shouldSkipMaintenanceCheck(pathname)) {
    return NextResponse.next()
  }

  // Authenticated Live Preview sessions can view the site during maintenance.
  const livePreviewCookie = request.cookies.get('payload_live_preview')?.value
  if (hasValidLivePreviewCookie(livePreviewCookie)) {
    return NextResponse.next()
  }

  try {
    const payload = await getPayload({ config: configPromise })
    const settings = await payload.findGlobal({
      slug: 'maintenance',
      depth: 1,
      overrideAccess: true,
    })

    if (settings.enabled !== true) {
      return NextResponse.next()
    }

    const endAt =
      typeof settings.endAt === 'string' ? Date.parse(settings.endAt) : NaN

    // The site resumes automatically after the deadline, even if the
    // administrator has not manually switched maintenance mode off.
    if (Number.isFinite(endAt) && endAt <= Date.now()) {
      return NextResponse.next()
    }

    return createMaintenanceResponse(
      settings,
      request.nextUrl.origin,
    )
  } catch (error) {
    // Fail open: a database outage must not turn into a second site outage.
    console.error('Unable to read maintenance settings; allowing the request.', error)
    return NextResponse.next()
  }
}

export const config = {
  matcher: ['/:path*'],
}
