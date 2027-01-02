// storage-adapter-import-placeholder
import { mongooseAdapter } from '@payloadcms/db-mongodb'
import { cloudStoragePlugin } from '@payloadcms/plugin-cloud-storage'
import { migrations } from './migrations'

import path from 'path'
import { buildConfig, type CollectionConfig, type PayloadRequest } from 'payload'
import { en } from 'payload/i18n/en'
import { fileURLToPath } from 'url'

import { Categories } from './collections/Categories'
import { Comments } from './collections/Comments'
import { Polls } from './collections/Polls'
import { Popups } from './collections/Popups'
import { Quizzes } from './collections/Quizzes'
import { Media } from './collections/Media'
import { WatermarkAssets } from './collections/WatermarkAssets'
import { NavigationMenus } from './collections/NavigationMenus'
import { Folders } from './collections/Folders'
import { Pages } from './collections/Pages'
import { Users } from './collections/Users'
import { Footer } from './Footer/config'
import { MediaSettings } from './globals/MediaSettings'
import { SiteIdentity } from './globals/SiteIdentity'
import { NotFoundPage } from './globals/NotFoundPage'
import { Maintenance } from './globals/Maintenance'
import { CookieSettings } from './globals/CookieSettings'
import { ContentProtection } from './globals/ContentProtection'
import { Header } from './Header/config'
import { plugins } from './plugins'
import { defaultLexical } from '@/fields/defaultLexical'
import { getServerSideURL } from './utilities/getURL'
import { Templates } from '@/collections/Templates'
import { sharpTransformer } from '@payloadcms/transformer-sharp'
import { createMediaWatermarkTransformer } from './utilities/media-storage/media-watermark-transformer'
import { createPayloadMediaWatermarkResolver } from './utilities/media-storage/payload-watermark-resolver'
import { createLocalMediaStorageAdapter } from './utilities/media-storage/local-adapter'
import { getMediaStorageRoot } from './utilities/media-storage/storage-root'
import { getAdminPath } from './utilities/getAdminPath'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const configuredAdminPath = process.env.PAYLOAD_ADMIN_PATH?.trim()
const adminPath = getAdminPath()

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

export default buildConfig({
  routes: {
    admin: adminPath,
  },
  i18n: {
    fallbackLanguage: 'en',
    supportedLanguages: { en },
  },
  admin: {
    components: {
      beforeLogin: ['@/components/BeforeLogin'],
    },
    importMap: {
      baseDir: path.resolve(dirname),
      importMapFile: path.resolve(dirname, 'app/(payload)/admin/importMap.js'),
    },
    user: Users.slug,
    livePreview: {
      breakpoints: [
        { label: 'Mobile', name: 'mobile', width: 375, height: 667 },
        { label: 'Tablet', name: 'tablet', width: 768, height: 1024 },
        { label: 'Desktop', name: 'desktop', width: 1440, height: 900 },
      ],
    },
  },
  editor: defaultLexical,
  db: mongooseAdapter({
    url: process.env.DATABASE_URI || '',
    prodMigrations: migrations,
  }),
  collections: [Pages as CollectionConfig, Comments, Polls, Popups, Quizzes, Media, WatermarkAssets, Folders, Categories, NavigationMenus, Users, Templates],
  cors: [getServerSideURL()].filter(Boolean),
  globals: [Header, Footer, MediaSettings, ContentProtection, SiteIdentity, NotFoundPage, Maintenance, CookieSettings],
  plugins: [
    ...plugins,
    cloudStoragePlugin({
      useCompositePrefixes: true,
      collections: {
        media: {
          adapter: createLocalMediaStorageAdapter({
            root: getMediaStorageRoot(),
            legacyRoot: path.resolve(dirname, '../public/media'),
            useCompositePrefixes: true,
          }),
        },
        'watermark-assets': {
          adapter: createLocalMediaStorageAdapter({
            root: getMediaStorageRoot(),
            useCompositePrefixes: true,
          }),
          prefix: 'watermarks/images',
        },
      },
    }),
  ],
  secret: process.env.PAYLOAD_SECRET,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  jobs: {
    access: {
      run: ({ req }: { req: PayloadRequest }): boolean => {
        if (req.user) return true
        const authHeader = req.headers.get('authorization')
        return authHeader === `Bearer ${process.env.CRON_SECRET}`
      },
    },
    tasks: [],
  },
  upload: {
    transformers: [
      sharpTransformer({
        collections: {
          media: {
            variants: [
              { name: 'thumbnail', width: 300 },
              { name: 'square', width: 500, height: 500 },
              { name: 'small', width: 600 },
              { name: 'medium', width: 900 },
              { name: 'large', width: 1400 },
              { name: 'xlarge', width: 1920 },
              { name: 'og', width: 1200, height: 630, crop: 'center' },
            ],
            focalPoint: true,
          },
        },
      }),
      createMediaWatermarkTransformer({
        resolveWatermark: createPayloadMediaWatermarkResolver(),
      }),
    ],
  },
})
