import React from 'react'

interface Props {
  className?: string
  loading?: 'lazy' | 'eager'
  priority?: 'auto' | 'high' | 'low'
}

export const Logo = (_props: Props) => {
  return (
    <span
      role="img"
      aria-label="Payload"
      className="site-header__logo block h-[34px] w-[9.375rem] shrink-0"
    />
  )
}
