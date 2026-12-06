'use client'

import { useHeaderTheme } from '@/providers/HeaderTheme'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React, { useEffect, useMemo, useState } from 'react'

import type { Header } from '@/payload-types'

import { Logo } from '@/components/Logo/Logo'
import { HeaderNav } from './Nav'

type HeaderAppearance = {
  backgroundColor?: string | null
  backgroundOpacity?: number | null
  textColor?: string | null
  hoverColor?: string | null
  iconColor?: string | null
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

const hexToRgba = (hex: string | null | undefined, opacity: number | null | undefined, fallback: string) => {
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

export const HeaderClient: React.FC<{ data: Header }> = ({ data }) => {
  const settings = data as HeaderSettings
  const [theme, setTheme] = useState<string | null>(null)
  const [scrollHidden, setScrollHidden] = useState(false)
  const { headerTheme, setHeaderTheme, headerOverHero } = useHeaderTheme()
  const pathname = usePathname()
  const hideOnScroll = settings.hideOnScroll === true

  useEffect(() => {
    setHeaderTheme(null)
  }, [pathname, setHeaderTheme])

  useEffect(() => {
    setTheme(headerTheme ?? null)
  }, [headerTheme])

  useEffect(() => {
    if (!hideOnScroll) {
      setScrollHidden(false)
      return
    }

    let previousY = window.scrollY
    const handleScroll = () => {
      const currentY = window.scrollY
      if (currentY < 80) {
        setScrollHidden(false)
      } else if (currentY > previousY + 2) {
        setScrollHidden(true)
      } else if (currentY < previousY - 2) {
        setScrollHidden(false)
      }
      previousY = currentY
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [hideOnScroll])

  const isOverHero = headerOverHero
  const defaultAppearance = settings.appearance?.default
  const appearance = (isOverHero ? settings.appearance?.overHero : defaultAppearance) || defaultAppearance
  const style = useMemo(() => ({
    '--site-header-background': hexToRgba(appearance?.backgroundColor, appearance?.backgroundOpacity, '#ffffff'),
    '--site-header-text': appearance?.textColor || 'hsl(var(--primary))',
    '--site-header-hover': appearance?.hoverColor || 'hsl(var(--primary))',
    '--site-header-icon': appearance?.iconColor || appearance?.textColor || 'hsl(var(--primary))',
    '--site-header-submenu-background': hexToRgba(
      appearance?.submenuBackgroundColor,
      appearance?.submenuBackgroundOpacity,
      '#ffffff',
    ),
    '--site-header-mobile-background': appearance?.submenuBackgroundColor
      ? hexToRgba(appearance.submenuBackgroundColor, appearance.submenuBackgroundOpacity, '#ffffff')
      : 'hsl(var(--background))',
    '--site-header-submenu-text': appearance?.submenuTextColor || 'hsl(var(--popover-foreground))',
  }) as React.CSSProperties, [appearance])

  return (
    <header
      className="site-header relative z-20"
      data-header-context={isOverHero ? 'hero' : 'regular'}
      data-theme={theme || undefined}
      style={{
        ...style,
        position: hideOnScroll ? 'sticky' : 'relative',
        top: hideOnScroll ? 0 : undefined,
        transform: scrollHidden ? 'translateY(-100%)' : 'translateY(0)',
        transition: 'transform 220ms ease',
        willChange: hideOnScroll ? 'transform' : undefined,
      }}
    >
      <style>{`
        .site-header { background: var(--site-header-background); }
        .site-header .text-primary { color: var(--site-header-text) !important; }
        .site-header a:hover, .site-header a:focus-visible, .site-header .text-primary:hover,\n        .site-header .text-primary:focus-visible { color: var(--site-header-hover) !important; }
        .site-header svg { color: var(--site-header-icon); }
        .site-header .site-header__search-icon, .site-header .site-header__mobile-toggle svg { color: var(--site-header-icon) !important; }
        .site-header__submenu { background: var(--site-header-submenu-background); }
        .site-header__submenu-link, .site-header__submenu span { color: var(--site-header-submenu-text) !important; }
        .site-header__mobile-menu { background: var(--site-header-mobile-background); }
        .site-header__mobile-menu, .site-header__mobile-menu a, .site-header__mobile-menu span,
        .site-header__mobile-menu button { color: var(--site-header-submenu-text); }
        .site-header__mobile-menu .text-primary { color: var(--site-header-submenu-text) !important; }
      `}</style>
      <div className="container flex items-end justify-between py-8 lg:gap-8">
        <Link href="/">
          <Logo loading="eager" priority="high" className="invert dark:invert-0" />
        </Link>
        <HeaderNav data={data} alignment={settings.menuAlignment || 'left'} />
      </div>
    </header>
  )
}
