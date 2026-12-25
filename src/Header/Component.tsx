import { HeaderClient } from './Component.client'
import { getCachedGlobal } from '@/utilities/getGlobals'
import React from 'react'

import type { Header } from '@/payload-types'

export async function Header() {
  const [headerData, identity] = await Promise.all([
    getCachedGlobal('header', 2)(),
    getCachedGlobal('site-identity', 1)(),
  ])

  const headerLogo = typeof identity.header?.logo === 'object' && identity.header.logo
    ? identity.header.logo
    : null

  return (
    <HeaderClient
      data={headerData as Header}
      logo={{
        src: headerLogo?.url || undefined,
        width: identity.header?.width ?? 150,
        height: identity.header?.height ?? 34,
      }}
    />
  )
}
