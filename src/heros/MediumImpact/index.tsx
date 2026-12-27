import React from 'react'

import type { Page } from '@/payload-types'

import { CMSLink } from '@/components/Link'
import { Media } from '@/components/Media'
import RichText from '@/components/RichText'

export const MediumImpactHeroContent: React.FC<Page['hero']> = ({
  links,
  richText,
}) => {
  return (
    <div className="container mb-8">
      {richText && (
        <RichText
          className="mb-6"
          data={richText}
          enableGutter={false}
        />
      )}

      {Array.isArray(links) && links.length > 0 && (
        <ul className="flex gap-4">
          {links.map(({ link }, i) => (
            <li key={i}>
              <CMSLink {...link} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export const MediumImpactHeroImage: React.FC<Page['hero']> = ({
  media,
}) => {
  if (!media || typeof media !== 'object') return null

  return (
    <div className="w-full">
      <Media
        className="w-full overflow-hidden rounded-xl"
        imgClassName="block h-auto w-full rounded-xl"
        videoClassName="block h-auto w-full rounded-xl"
        priority
        resource={media}
      />

      {media.caption && (
        <div className="mt-3">
          <p>{media.caption}</p>
        </div>
      )}
    </div>
  )
}

export const MediumImpactHero: React.FC<Page['hero']> = (props) => {
  return (
    <>
      <MediumImpactHeroContent {...props} />
      <div className="container">
        <MediumImpactHeroImage {...props} />
      </div>
    </>
  )
}
