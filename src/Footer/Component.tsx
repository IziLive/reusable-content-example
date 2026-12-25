import { getCachedGlobal } from '@/utilities/getGlobals'
import Link from 'next/link'
import React from 'react'

import type { Footer, NavigationMenu } from '@/payload-types'

type SiteIdentityData = {
  footer?: {
    logo?: { url?: string } | number | null
    darkLogo?: { url?: string } | number | null
    width?: number | null
    mobileWidth?: number | null
    height?: number | null
  }
}

import { ThemeSelector } from '@/providers/Theme/ThemeSelector'
import { CMSLink } from '@/components/Link'
import { Logo } from '@/components/Logo/Logo'
import { CookieSettingsLink } from '@/components/CookieConsent'

type MenuItem = NonNullable<NavigationMenu['items']>[number]

const getMenuItemHref = (item: MenuItem): string | null => {
  if (item.linkType === 'custom') {
    return item.url || null
  }

  if (item.linkType !== 'reference' || !item.reference) {
    return null
  }

  const { relationTo, value } = item.reference

  if (typeof value !== 'object' || value === null) {
    return null
  }

  return relationTo === 'categories' ? `/category/${value.slug}` : `/${value.slug}`
}

export async function Footer() {
  const [footerData, identity] = await Promise.all([
    getCachedGlobal('footer', 2)() as Promise<Footer>,
    getCachedGlobal('site-identity', 1)() as Promise<SiteIdentityData>,
  ])

  const footerLogo = typeof identity.footer?.logo === 'object' && identity.footer.logo
    ? identity.footer.logo
    : null
  const footerDarkLogo = typeof identity.footer?.darkLogo === 'object' && identity.footer.darkLogo
    ? identity.footer.darkLogo
    : null

  const menu = typeof footerData.menu === 'object' && footerData.menu ? footerData.menu : null
  const menuItems = menu?.items || []
  const navItems = footerData?.navItems || []

  return (
    <footer className="site-footer mt-auto border-t border-border bg-card text-card-foreground">
      <div className="container py-8 gap-8 flex flex-col md:flex-row md:justify-between">
        <Link className="flex items-center" href="/">
          <Logo
            src={footerLogo?.url || undefined}
            darkSrc={footerDarkLogo?.url || undefined}
            width={identity.footer?.width ?? 150}
            mobileWidth={identity.footer?.mobileWidth ?? 120}
            height={identity.footer?.height ?? 34}
          />
        </Link>

        <div className="flex flex-col-reverse items-start md:flex-row gap-4 md:items-center">
          <ThemeSelector />
          <CookieSettingsLink />
          <nav aria-label="Footer navigation" className="flex flex-col md:flex-row gap-4">
            {menuItems.length > 0
              ? menuItems.map((item, i) => {
                  const href = getMenuItemHref(item)
                  const children = item.children || []

                  return (
                    <div key={item.id || `${item.label}-${i}`} className="flex flex-col gap-2">
                      {href ? (
                        <Link href={href} className="text-card-foreground hover:underline">
                          {item.label}
                        </Link>
                      ) : (
                        <span className="text-card-foreground">{item.label}</span>
                      )}

                      {children.length > 0 && (
                        <div className="flex flex-col gap-2">
                          {children.map((child, childIndex) => {
                            const childHref = getMenuItemHref(child)

                            return childHref ? (
                              <Link
                                key={child.id || `${child.label}-${childIndex}`}
                                href={childHref}
                                className="text-sm text-card-foreground/80 hover:underline"
                              >
                                {child.label}
                              </Link>
                            ) : (
                              <span
                                key={child.id || `${child.label}-${childIndex}`}
                                className="text-sm text-card-foreground/80"
                              >
                                {child.label}
                              </span>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })
              : navItems.map(({ link }, i) => (
                  <CMSLink className="text-card-foreground" key={i} {...link} />
                ))}
          </nav>
        </div>
      </div>
    </footer>
  )
}
