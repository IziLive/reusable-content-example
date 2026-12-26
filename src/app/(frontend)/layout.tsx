import type { Metadata } from 'next'

import { cn } from '@/utilities/ui'
import { GeistMono } from 'geist/font/mono'
import { GeistSans } from 'geist/font/sans'
import React from 'react'

import { Footer } from '@/Footer/Component'
import { BackToTop } from '@/components/BackToTop'
import { CookieConsent } from '@/components/CookieConsent'
import { Popups } from '@/components/Popups'
import '@/components/Popups/styles.css'
import '@/components/CookieConsent/styles.css'
import { Header } from '@/Header/Component'
import { Providers } from '@/providers'
import { InitTheme } from '@/providers/Theme/InitTheme'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'

import './globals.css'
import '@/custom/styles/custom.css'
import { getServerSideURL } from '@/utilities/getURL'
import { getCachedGlobal } from '@/utilities/getGlobals'

type SiteIdentityData = {
  favicon?: { url?: string; mimeType?: string } | number | null
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const identity = await getCachedGlobal('site-identity', 1)() as SiteIdentityData
  const favicon = typeof identity.favicon === 'object' && identity.favicon ? identity.favicon : null

  return (
    <html className={cn(GeistSans.variable, GeistMono.variable)} lang="ru" suppressHydrationWarning>
      <head>
        {favicon?.url ? (
          <link href={favicon.url} rel="icon" type={favicon.mimeType || undefined} />
        ) : (
          <>
            <link href="/favicon.ico" rel="icon" sizes="32x32" />
            <link href="/favicon.svg" rel="icon" type="image/svg+xml" />
          </>
        )}
      </head>
      <body>
        <InitTheme />
        <Providers>
          <Header />
          {children}
          <Footer />
          <BackToTop />
          <CookieConsent />
          <Popups />
        </Providers>
      </body>
    </html>
  )
}

export const metadata: Metadata = {
  metadataBase: new URL(getServerSideURL()),
  openGraph: mergeOpenGraph(),
  twitter: null,
}
