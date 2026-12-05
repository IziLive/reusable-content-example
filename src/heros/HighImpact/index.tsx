'use client'

import { useHeaderTheme } from '@/providers/HeaderTheme'
import React, { useEffect } from 'react'

import type { Page } from '@/payload-types'

import { CMSLink } from '@/components/Link'
import { Media } from '@/components/Media'
import RichText from '@/components/RichText'

export const HighImpactHero: React.FC<Page['hero']> = ({
  highImpactOverlay = 'none',
  highImpactOverlayOpacity = 35,
  highImpactTextColor = 'light',
  links,
  media,
  richText,
}) => {
  const { setHeaderTheme } = useHeaderTheme()
  const headerTheme = highImpactTextColor === 'dark' ? 'light' : 'dark'

  useEffect(() => {
    setHeaderTheme(headerTheme)
  }, [headerTheme, setHeaderTheme])

  const overlayColor = highImpactTextColor === 'dark' ? '255, 255, 255' : '0, 0, 0'
  const overlayAlpha = Math.min(80, Math.max(0, Number(highImpactOverlayOpacity ?? 35))) / 100

  const overlayBackground =
    highImpactOverlay === 'gradient'
      ? `linear-gradient(to bottom, rgba(${overlayColor}, ${overlayAlpha}) 0%, rgba(${overlayColor}, ${overlayAlpha * 0.65}) 45%, rgba(${overlayColor}, 0) 100%)`
      : highImpactOverlay === 'solid'
        ? `rgba(${overlayColor}, ${overlayAlpha})`
        : undefined

  return (
    <div
      className="relative isolate -mt-[10.4rem] flex items-center justify-center"
      data-theme={headerTheme}
    >
      {overlayBackground && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[10.4rem]"
          style={{ background: overlayBackground }}
        />
      )}
      <div className="container relative z-10 mb-8 flex items-center justify-center">
        <div className="max-w-[36.5rem] md:text-center">
          {richText && <RichText
              className="high-impact-hero__rich-text mb-6"
              data-text-color={highImpactTextColor}
              data={richText}
              enableGutter={false}
            />}
          {Array.isArray(links) && links.length > 0 && (
            <ul className="flex gap-4 md:justify-center">
              {links.map(({ link }, i) => (
                <li key={i}>
                  <CMSLink {...link} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div className="min-h-[80vh] select-none">
        {media && typeof media === 'object' && (
          <Media fill imgClassName="-z-10 object-cover" priority resource={media} />
        )}
      </div>
    </div>
  )
}
