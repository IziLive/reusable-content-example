import { withPayload } from '@payloadcms/next/withPayload'

import redirects from './redirects.js'

const NEXT_PUBLIC_SERVER_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : undefined || process.env.__NEXT_PRIVATE_ORIGIN || 'http://localhost:3000'

const configuredAdminPath = process.env.PAYLOAD_ADMIN_PATH?.trim()
const adminPath = configuredAdminPath
  ? `/${configuredAdminPath.replace(/^\/+|\/+$/g, '')}`
  : '/admin'

if (process.env.NODE_ENV === 'production' && !configuredAdminPath) {
  throw new Error('PAYLOAD_ADMIN_PATH must be set in production.')
}

if (
  configuredAdminPath &&
  (adminPath === '/admin' || !/^\/[A-Za-z0-9_-]{24,128}$/.test(adminPath))
) {
  throw new Error(
    'PAYLOAD_ADMIN_PATH must be a secret single path segment with 24-128 letters, numbers, hyphens, or underscores, and must not be /admin.',
  )
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    qualities: [75, 100],
    localPatterns: [
      {
        pathname: '/api/media/**',
      },
    ],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'payload.nonventra.space',
        pathname: '/api/media/**',
        // Внимание: не указывайте здесь search, иначе параметры запроса будут запрещены
      },
    ],
  },
  experimental: {
    serverActions: {
      allowedOrigins:
        process.env.NODE_ENV === 'development'
          ? ['localhost:3000']
          : [],
    },
  },
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
  reactStrictMode: true,
  output: 'standalone',
  outputFileTracingIncludes: {
    '/api/*': ['./node_modules/.pnpm/strtok3@10.8.0/node_modules/strtok3/lib/**/*'],
  },
  async rewrites() {
    if (adminPath === '/admin') {
      return []
    }

    return [
      {
        source: `${adminPath}/:path*`,
        destination: '/admin/:path*',
      },
    ]
  },
  redirects,
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
