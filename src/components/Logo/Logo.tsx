import React from 'react'

interface Props {
  src?: string | null
  darkSrc?: string | null
  width?: number | null
  mobileWidth?: number | null
  height?: number | null
  className?: string
  loading?: 'lazy' | 'eager'
  priority?: 'auto' | 'high' | 'low'
}

export const Logo = ({
  src,
  darkSrc,
  width = 150,
  mobileWidth = 110,
  height = 34,
  className = '',
  loading = 'lazy',
  priority = 'auto',
}: Props) => {
  const lightSource = src || darkSrc || '/media/izilive-logo.svg'
  const darkSource = darkSrc || src || '/media/izilive-logo.svg'

  return (
    <>
      <style>{`
        .site-logo-image {
          width: auto;
          height: auto;
          max-width: min(var(--site-logo-max-width, 150px), 100%);
          max-height: var(--site-logo-max-height, 34px);
        }
        .site-logo-image--dark {
          display: none;
        }
        html[data-theme='dark'] .site-logo-image--light {
          display: none;
        }
        html[data-theme='dark'] .site-logo-image--dark {
          display: block;
        }
        @media (max-width: 767px) {
          .site-logo-image {
            max-width: min(var(--site-logo-mobile-max-width, 110px), 100%);
          }
        }
      `}</style>
      <img
        src={lightSource}
        alt="Главная страница IziLive"
        loading={loading}
        fetchPriority={priority}
        className={`site-logo-image site-logo-image--light site-header__logo block shrink-0 object-contain ${className}`.trim()}
        style={{
          '--site-logo-max-width': `${width ?? 150}px`,
          '--site-logo-mobile-max-width': `${mobileWidth ?? 110}px`,
          '--site-logo-max-height': `${height ?? 34}px`,
        } as React.CSSProperties}
      />
      <img
        src={darkSource}
        alt="Главная страница IziLive"
        loading={loading}
        fetchPriority={priority}
        aria-hidden="true"
        className={`site-logo-image site-logo-image--dark site-header__logo block shrink-0 object-contain ${className}`.trim()}
        style={{
          '--site-logo-max-width': `${width ?? 150}px`,
          '--site-logo-mobile-max-width': `${mobileWidth ?? 110}px`,
          '--site-logo-max-height': `${height ?? 34}px`,
        } as React.CSSProperties}
      />
    </>
  )
}
