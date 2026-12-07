'use client'

import Link from 'next/link'
import React, { useEffect, useMemo, useRef } from 'react'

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

const appearanceVariables = (
  appearance: HeaderAppearance | null | undefined,
  prefix: string,
  isHero = false,
) => {
  // An empty field means no override: use the active theme or the built-in Hero styling.
  const textFallback = isHero ? '#ffffff' : 'hsl(var(--primary))'
  const backgroundFallback = isHero ? 'transparent' : 'hsl(var(--background))'
  const iconFallback = isHero ? '#ffffff' : 'hsl(var(--primary))'

  const background = appearance?.backgroundColor
    ? hexToRgba(appearance.backgroundColor, appearance.backgroundOpacity, '#ffffff')
    : backgroundFallback
  // Desktop Hero submenus stay transparent by default. Mobile navigation is always
  // rendered on a solid surface so its links remain readable over the page content.
  const submenuBackground = appearance?.submenuBackgroundColor
    ? hexToRgba(appearance.submenuBackgroundColor, appearance.submenuBackgroundOpacity, '#ffffff')
    : isHero
      ? 'transparent'
      : 'hsl(var(--popover))'

  return {
    [`--site-header-${prefix}-background`]: background,
    [`--site-header-${prefix}-text`]: appearance?.textColor || textFallback,
    [`--site-header-${prefix}-hover`]: appearance?.hoverColor || textFallback,
    [`--site-header-${prefix}-icon`]: appearance?.iconColor || appearance?.textColor || iconFallback,
    [`--site-header-${prefix}-logo`]: appearance?.logoColor || appearance?.iconColor || appearance?.textColor || iconFallback,
    [`--site-header-${prefix}-submenu-background`]: submenuBackground,
    [`--site-header-${prefix}-submenu-text`]: appearance?.submenuTextColor || appearance?.textColor || textFallback,
  }
}

export const HeaderClient: React.FC<{ data: Header }> = ({ data }) => {
  const settings = data as HeaderSettings
  const headerRef = useRef<HTMLElement>(null)
  const hideOnScroll = settings.hideOnScroll === true
  const regularAppearance = settings.appearance?.default
  // Scrolling controls visibility only. Theme colors are the fallback only while
  // the user has not configured any Header appearance values.
  const hasCustomAppearance = Object.values(regularAppearance || {}).some(
    (value) => value !== null && value !== undefined && value !== '',
  )
  const useThemeColors = !hasCustomAppearance
  // One shared appearance configuration is used on regular pages and over every Hero.
  const heroAppearance = regularAppearance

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
    ...appearanceVariables(heroAppearance, 'hero', true),
  }) as React.CSSProperties, [regularAppearance, heroAppearance])

  return (
    <header
      ref={headerRef}
      className="site-header relative z-20 w-full"
      data-hide-on-scroll={hideOnScroll ? "true" : "false"}
      data-use-theme-colors={useThemeColors ? "true" : "false"}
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
        .site-header .site-header__submenu {
          background: transparent !important;
          background-color: transparent !important;
        }
        .site-header__submenu-link, .site-header__submenu span {
          color: var(--site-header-regular-submenu-text) !important;
        }
        /* Mobile navigation is independent of all custom desktop appearance settings. */
        .site-header__mobile-menu {
          background: hsl(var(--background)) !important;
          background-color: hsl(var(--background)) !important;
          color: hsl(var(--foreground));
          opacity: 1;
        }

        .site-header__logo {
          background-color: var(--site-header-regular-logo);
          -webkit-mask: url('https://raw.githubusercontent.com/payloadcms/payload/main/packages/ui/src/assets/payload-logo-light.svg') center / contain no-repeat;
          mask: url('https://raw.githubusercontent.com/payloadcms/payload/main/packages/ui/src/assets/payload-logo-light.svg') center / contain no-repeat;
        }

        /* Hero appearance follows page markup directly; no observer/state race. */
        body:has(.high-impact-hero) .site-header {
          background: var(--site-header-hero-background);
        }
        body:has(.high-impact-hero) .site-header .text-primary {
          color: var(--site-header-hero-text) !important;
        }
        body:has(.high-impact-hero) .site-header a:hover,
        body:has(.high-impact-hero) .site-header a:focus-visible,
        body:has(.high-impact-hero) .site-header .text-primary:hover,
        body:has(.high-impact-hero) .site-header .text-primary:focus-visible {
          color: var(--site-header-hero-hover) !important;
        }
        body:has(.high-impact-hero) .site-header svg,
        body:has(.high-impact-hero) .site-header .site-header__search-icon,
        body:has(.high-impact-hero) .site-header .site-header__mobile-toggle svg {
          color: var(--site-header-hero-icon) !important;
        }
        body:has(.high-impact-hero) .site-header .site-header__submenu {
          background: transparent !important;
          background-color: transparent !important;
        }
        body:has(.high-impact-hero) .site-header .site-header__submenu-link,
        body:has(.high-impact-hero) .site-header .site-header__submenu span {
          color: var(--site-header-hero-submenu-text) !important;
        }
        /* When hide-on-scroll is enabled, desktop header colors come from the active site theme,
           not the custom Header appearance fields. Mobile rules are intentionally unaffected. */
        @media (min-width: 1024px) {
          .site-header[data-hide-on-scroll="true"][data-use-theme-colors="true"] {
            background: hsl(var(--background)) !important;
          }
          .site-header[data-hide-on-scroll="true"][data-use-theme-colors="true"] .text-primary,
          .site-header[data-hide-on-scroll="true"][data-use-theme-colors="true"] .site-header__submenu-link,
          .site-header[data-hide-on-scroll="true"][data-use-theme-colors="true"] .site-header__submenu span {
            color: hsl(var(--foreground)) !important;
          }
          .site-header[data-hide-on-scroll="true"][data-use-theme-colors="true"] a:hover,
          .site-header[data-hide-on-scroll="true"][data-use-theme-colors="true"] a:focus-visible,
          .site-header[data-hide-on-scroll="true"][data-use-theme-colors="true"] .text-primary:hover,
          .site-header[data-hide-on-scroll="true"][data-use-theme-colors="true"] .text-primary:focus-visible {
            color: hsl(var(--foreground)) !important;
          }
          .site-header[data-hide-on-scroll="true"][data-use-theme-colors="true"] svg,
          .site-header[data-hide-on-scroll="true"][data-use-theme-colors="true"] .site-header__search-icon {
            color: hsl(var(--foreground)) !important;
          }
          .site-header[data-hide-on-scroll="true"][data-use-theme-colors="true"] .site-header__logo {
            background-color: hsl(var(--foreground)) !important;
          }
          .site-header[data-hide-on-scroll="true"][data-use-theme-colors="true"] .site-header__submenu {
            background: hsl(var(--popover)) !important;
            background-color: hsl(var(--popover)) !important;
          }

          /* On Hero pages, theme foreground must override the built-in white Hero text. */
          body:has(.high-impact-hero) .site-header[data-hide-on-scroll="true"][data-use-theme-colors="true"][data-use-theme-colors="true"] .text-primary,
          body:has(.high-impact-hero) .site-header[data-hide-on-scroll="true"][data-use-theme-colors="true"][data-use-theme-colors="true"] .site-header__submenu-link,
          body:has(.high-impact-hero) .site-header[data-hide-on-scroll="true"][data-use-theme-colors="true"][data-use-theme-colors="true"] .site-header__submenu span {
            color: hsl(var(--foreground)) !important;
          }
          body:has(.high-impact-hero) .site-header[data-hide-on-scroll="true"][data-use-theme-colors="true"][data-use-theme-colors="true"] a:hover,
          body:has(.high-impact-hero) .site-header[data-hide-on-scroll="true"][data-use-theme-colors="true"][data-use-theme-colors="true"] a:focus-visible,
          body:has(.high-impact-hero) .site-header[data-hide-on-scroll="true"][data-use-theme-colors="true"][data-use-theme-colors="true"] .text-primary:hover,
          body:has(.high-impact-hero) .site-header[data-hide-on-scroll="true"][data-use-theme-colors="true"][data-use-theme-colors="true"] .text-primary:focus-visible {
            color: hsl(var(--foreground)) !important;
          }
          body:has(.high-impact-hero) .site-header[data-hide-on-scroll="true"][data-use-theme-colors="true"][data-use-theme-colors="true"] svg,
          body:has(.high-impact-hero) .site-header[data-hide-on-scroll="true"][data-use-theme-colors="true"][data-use-theme-colors="true"] .site-header__search-icon {
            color: hsl(var(--foreground)) !important;
          }
          body:has(.high-impact-hero) .site-header[data-hide-on-scroll="true"][data-use-theme-colors="true"][data-use-theme-colors="true"] .site-header__logo {
            background-color: hsl(var(--foreground)) !important;
          }

        }

        /* Mobile header and navigation use theme tokens only. Desktop custom settings stay untouched. */
        @media (max-width: 1023px) {
          .site-header {
            background: hsl(var(--background)) !important;
            background-color: hsl(var(--background)) !important;
          }
          .site-header .site-header__logo {
            background-color: hsl(var(--foreground)) !important;
          }
          .site-header .site-header__mobile-toggle,
          .site-header .site-header__mobile-toggle.text-primary,
          .site-header .site-header__mobile-toggle svg {
            color: hsl(var(--foreground)) !important;
          }
          .site-header .site-header__mobile-menu {
            background: hsl(var(--background)) !important;
            background-color: hsl(var(--background)) !important;
            color: hsl(var(--foreground)) !important;
            opacity: 1;
          }
          .site-header .site-header__mobile-menu a,
          .site-header .site-header__mobile-menu span,
          .site-header .site-header__mobile-menu button,
          .site-header .site-header__mobile-menu .text-primary,
          .site-header .site-header__mobile-menu svg {
            color: hsl(var(--foreground)) !important;
          }
          /* Hero desktop overrides must not leak into the mobile header either. */
          body:has(.high-impact-hero) .site-header .site-header__mobile-toggle,
          body:has(.high-impact-hero) .site-header .site-header__mobile-toggle.text-primary,
          body:has(.high-impact-hero) .site-header .site-header__mobile-toggle svg,
          body:has(.high-impact-hero) .site-header .site-header__mobile-menu,
          body:has(.high-impact-hero) .site-header .site-header__mobile-menu a,
          body:has(.high-impact-hero) .site-header .site-header__mobile-menu span,
          body:has(.high-impact-hero) .site-header .site-header__mobile-menu button,
          body:has(.high-impact-hero) .site-header .site-header__mobile-menu .text-primary,
          body:has(.high-impact-hero) .site-header .site-header__mobile-menu svg {
            color: hsl(var(--foreground)) !important;
          }
        }
        body:has(.high-impact-hero) .site-header .site-header__logo {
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
