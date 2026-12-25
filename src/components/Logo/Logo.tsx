import React from 'react'

interface Props {
  src?: string | null
  width?: number | null
  height?: number | null
  className?: string
  loading?: 'lazy' | 'eager'
  priority?: 'auto' | 'high' | 'low'
}

export const Logo = ({
  src,
  width = 150,
  height = 34,
  className = '',
  loading = 'lazy',
  priority = 'auto',
}: Props) => {
  return (
    <img
      src={src || '/media/izilive-logo.svg'}
      alt="Главная страница IziLive"
      loading={loading}
      fetchPriority={priority}
      className={`site-header__logo block shrink-0 object-contain ${className}`.trim()}
      style={{
        width: width ?? 150,
        height: height ?? 34,
        maxWidth: '100%',
      }}
    />
  )
}
