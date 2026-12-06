'use client'

import { useHeaderTheme } from '@/providers/HeaderTheme'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

import type { Header } from '@/payload-types'

import { Logo } from '@/components/Logo/Logo'
import { HeaderNav } from './Nav'

type HeaderAppearance = {
  backgroundColor?: string | null
  backgroundOpacity?: number | null
  textColor?: string | null
  hoverColor?: string | null
  iconColor?: string | null
  logoColor?: string | null
  submenuBackgroundColor?: string | null
  submenuBackgroundOpacity?: number | null
  submenuTextColor?: string | null
}

type HeaderSettings = Header & {
  menuAlignment?: 'left' | 'center' | 'right' | null
  hideOnScroll?: boolean | null
  appearance?: {
    default?: HeaderAppearance | null
    overHero?: HeaderAppearance | null
  } | null
}

const hexToRgba = (
  hex: string | null | undefined,
  opacity: number | null | undefined,
  fallback: string,
) => {
  const value = hex && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex) ? hex : fallback
  const normalized = value.length === 4
    ? value.slice(1).split('').map((part) => part + part).join('')
    : value.slice(1)
  const red = parseInt(normalized.slice(0, 2), 16)
  const green = parseInt(normalized.slice(2, 4), 16)
  const blue = parseInt(normalized.slice(4, 6), 16)
  const alpha = Math.min(100, Math.max(0, opacity ?? 100)) / 100
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`
}

const appearanceVariables = (appearance: HeaderAppearance | null | undefined, prefix: string) => ({
  [`--site-header-${prefix}-background`]: hexToRgba(
    appearance?.backgroundColor,
    appearance?.backgroundOpacity,
    '#ffffff',
  ),
  [`--site-header-${prefix}-text`]: appearance?.textColor || 'hsl(var(--primary))',
  [`--site-header-${prefix}-hover`]: appearance?.hoverColor || 'hsl(var(--primary))',
  [`--site-header-${prefix}-icon`]: appearance?.iconColor || appearance?.textColor || 'hsl(var(--primary))',
  [`--site-header-${prefix}-logo`]: appearance?.logoColor || appearance?.iconColor || appearance?.textColor || 'hsl(var(--primary))',
  [`--site-header-${prefix}-submenu-background`]: hexToRgba(
    appearance?.submenuBackgroundColor,
    appearance?.submenuBackgroundOpacity,
    '#ffffff',
  ),
  [`--site-header-${prefix}-mobile-background`]: appearance?.submenuBackgroundColor
    ? hexToRgba(appearance.submenuBackgroundColor, appearance.submenuBackgroundOpacity, '#ffffff')
    : 'hsl(var(--background))',
  [`--site-header-${prefix}-submenu-text`]: appearance?.submenuTextColor || 'hsl(var(--popover-foreground))',
})

export const HeaderClient: React.FC<{ data: Header }> = ({ data }) => {
  const settings = data as HeaderSettings
  const [theme, setTheme] = useState<string | null>(null)
  const [isHeroPage, setIsHeroPage] = useState(false)
  const headerRef = useRef<HTMLElement>(null)
  const { headerTheme, setHeaderTheme } = useHeaderTheme()
  const pathname = usePathname()
  const hideOnScroll = settings.hideOnScroll === true
  const regularAppearance = settings.appearance?.default
  const heroAppearance = settings.appearance?.overHero

  useEffect(() => {
    setHeaderTheme(null)
  }, [pathname, setHeaderTheme])

  // Detect the rendered hero independently of the global theme and admin toolbar.
  useLayoutEffect(() => {
    const syncHeroAppearance = () => {
      const next = Boolean(document.querySelector('.high-impact-hero'))
      setIsHeroPage((current) => current === next ? current : next)
    }

    syncHeroAppearance()

    // Re-check when page content is inserted or replaced (including client navigation).
    const observer = new MutationObserver(syncHeroAppearance)
    observer.observe(document.body, { childList: true, subtree: true })

    return () => observer.disconnect()
  }, [pathname])

  useEffect(() => {
    setTheme(headerTheme ?? null)
  }, [headerTheme])

  // Move the header by the same number of pixels as the page scrolls.
  // This avoids threshold-based jumps and keeps the motion synchronized with scrolling.
  useEffect(() => {
    const header = headerRef.current
    if (!header) return

    let previousY = Math.max(0, window.scrollY)
    let hiddenOffset = 0

    const handleScroll = () => {
      const currentY = Math.max(0, window.scrollY)
      const delta = currentY - previousY
      previousY = currentY

      if (currentY <= 80) {
        hiddenOffset = 0
        header.style.transform = 'translate3d(0, 0, 0)'
        return
      }

      if (Math.abs(delta) < 1) return

      const headerHeight = header.offsetHeight || 1
      hiddenOffset = Math.min(headerHeight, Math.max(0, hiddenOffset + delta))
      header.style.transform = `translate3d(0, -${hiddenOffset}px, 0)`
    }

    header.style.transform = 'translate3d(0, 0, 0)'
    if (hideOnScroll) {
      window.addEventListener('scroll', handleScroll, { passive: true })
    }

    return () => {
      window.removeEventListener('scroll', handleScroll)
      header.style.transform = 'translate3d(0, 0, 0)'
    }
  }, [hideOnScroll])

  const style = useMemo(() => ({
    ...appearanceVariables(regularAppearance, 'regular'),
    ...appearanceVariables(heroAppearance, 'hero'),
  }) as React.CSSProperties, [regularAppearance, heroAppearance])

  return (
    <header
      ref={headerRef}
      className="site-header relative z-20 w-full"
      data-theme={theme || undefined}
      data-header-appearance={isHeroPage ? 'hero' : 'regular'}
      style={{
        ...style,
        position: hideOnScroll ? 'sticky' : 'relative',
        top: hideOnScroll ? 0 : undefined,
      }}
    >
      <style>{`
        .site-header {
          width: 100%;
          background: var(--site-header-regular-background);
          transform: translate3d(0, 0, 0);
          transition: none;
          will-change: transform;
        }
        .site-header .text-primary { color: var(--site-header-regular-text) !important; }
        .site-header a:hover, .site-header a:focus-visible, .site-header .text-primary:hover,
        .site-header .text-primary:focus-visible { color: var(--site-header-regular-hover) !important; }
        .site-header svg { color: var(--site-header-regular-icon); }
        .site-header .site-header__search-icon, .site-header .site-header__mobile-toggle svg {
          color: var(--site-header-regular-icon) !important;
        }
        .site-header__submenu { background: var(--site-header-regular-submenu-background); }
        .site-header__submenu-link, .site-header__submenu span {
          color: var(--site-header-regular-submenu-text) !important;
        }
        .site-header__mobile-menu { background: var(--site-header-regular-mobile-background); }
        .site-header__mobile-menu, .site-header__mobile-menu a, .site-header__mobile-menu span,
        .site-header__mobile-menu button { color: var(--site-header-regular-submenu-text); }
        .site-header__mobile-menu .text-primary {
          color: var(--site-header-regular-submenu-text) !important;
        }
        .site-header__logo {
          background-color: var(--site-header-regular-logo);
          -webkit-mask: url('https://raw.githubusercontent.com/payloadcms/payload/main/packages/ui/src/assets/payload-logo-light.svg') center / contain no-repeat;
          mask: url('https://raw.githubusercontent.com/payloadcms/payload/main/packages/ui/src/assets/payload-logo-light.svg') center / contain no-repeat;
        }

        /* The hero context is derived from the rendered page, not transient React effects. */
        .site-header[data-header-appearance="hero"] {
          background: var(--site-header-hero-background);
        }
        .site-header[data-header-appearance="hero"] .text-primary {
          color: var(--site-header-hero-text) !important;
        }
        .site-header[data-header-appearance="hero"] a:hover,
        .site-header[data-header-appearance="hero"] a:focus-visible,
        .site-header[data-header-appearance="hero"] .text-primary:hover,
        .site-header[data-header-appearance="hero"] .text-primary:focus-visible {
          color: var(--site-header-hero-hover) !important;
        }
        .site-header[data-header-appearance="hero"] svg,
        .site-header[data-header-appearance="hero"] .site-header__search-icon,
        .site-header[data-header-appearance="hero"] .site-header__mobile-toggle svg {
          color: var(--site-header-hero-icon) !important;
        }
        .site-header[data-header-appearance="hero"] .site-header__submenu {
          background: var(--site-header-hero-submenu-background);
        }
        .site-header[data-header-appearance="hero"] .site-header__submenu-link,
        .site-header[data-header-appearance="hero"] .site-header__submenu span {
          color: var(--site-header-hero-submenu-text) !important;
        }
        .site-header[data-header-appearance="hero"] .site-header__mobile-menu {
          background: var(--site-header-hero-mobile-background);
        }
        .site-header[data-header-appearance="hero"] .site-header__mobile-menu,
        .site-header[data-header-appearance="hero"] .site-header__mobile-menu a,
        .site-header[data-header-appearance="hero"] .site-header__mobile-menu span,
        .site-header[data-header-appearance="hero"] .site-header__mobile-menu button,
        .site-header[data-header-appearance="hero"] .site-header__mobile-menu .text-primary {
          color: var(--site-header-hero-submenu-text) !important;
        }
        .site-header[data-header-appearance="hero"] .site-header__logo {
          background-color: var(--site-header-hero-logo);
        }
      `}</style>
      <div className="container flex w-full items-end justify-between py-8 lg:gap-8">
        <Link href="/" className="shrink-0" aria-label="Home">
          <Logo loading="eager" priority="high" />
        </Link>
        <HeaderNav data={data} alignment={settings.menuAlignment || 'left'} />
      </div>
    </header>
  )
}
