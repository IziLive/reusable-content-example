import React from 'react'

interface Props {
  className?: string
  loading?: 'lazy' | 'eager'
  priority?: 'auto' | 'high' | 'low'
}

export const Logo = (_props: Props) => {
  return (
    <img
      src="/media/izilive-logo.svg"
      alt="Главная страница IziLive"
      className="site-header__logo block h-[34px] w-[9.375rem] shrink-0 object-contain"
    />
  )
}
