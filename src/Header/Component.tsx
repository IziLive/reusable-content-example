import { HeaderClient } from './Component.client'
import { getCachedGlobal } from '@/utilities/getGlobals'
import React from 'react'

import type { Header } from '@/payload-types'

type SiteIdentityData = {
  header?: {
    logo?: { url?: string } | number | null
    darkLogo?: { url?: string } | number | null
    width?: number | null
    mobileWidth?: number | null
    height?: number | null
  }
}

export async function Header() {
  const [headerData, identity] = await Promise.all([
    getCachedGlobal('header', 2)(),
    getCachedGlobal('site-identity', 1)() as Promise<SiteIdentityData>,
  ])

  const headerLogo = typeof identity.header?.logo === 'object' && identity.header.logo
    ? identity.header.logo
    : null
  const headerDarkLogo = typeof identity.header?.darkLogo === 'object' && identity.header.darkLogo
    ? identity.header.darkLogo
    : null

  return (
    <HeaderClient
      data={headerData as Header}
      logo={{
        src: headerLogo?.url || undefined,
        darkSrc: headerDarkLogo?.url || undefined,
        width: identity.header?.width ?? 150,
        mobileWidth: identity.header?.mobileWidth ?? 110,
        height: identity.header?.height ?? 34,
      }}
    />
  )
}
