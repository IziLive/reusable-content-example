import { Button, type ButtonProps } from '@/components/ui/button'
import { cn } from '@/utilities/ui'
import { isLegacyAdminHref } from '@/utilities/isLegacyAdminHref'
import Link from 'next/link'
import React from 'react'

import type { Page } from '@/payload-types'

type CMSLinkType = {
  appearance?: 'inline' | ButtonProps['variant']
  children?: React.ReactNode
  className?: string
  label?: string | null
  newTab?: boolean | null
  reference?: {
    relationTo: 'pages'
    value: Page | string | number
  } | null
  size?: ButtonProps['size'] | null
  type?: 'custom' | 'reference' | 'popup' | null
  url?: string | null
  popup?: string | number | { id?: string | number; manualTriggerKey?: string | null } | null
}

export const CMSLink: React.FC<CMSLinkType> = (props) => {
  const {
    type,
    appearance = 'inline',
    children,
    className,
    label,
    newTab,
    reference,
    size: sizeFromProps,
    url,
    popup,
  } = props

  if (type === 'popup') {
    const popupId = typeof popup === 'object' && popup ? popup.id : popup
    const popupKey = typeof popup === 'object' && popup ? popup.manualTriggerKey : null
    if (popupId == null) return null
    const handlePopupClick = () => {
      window.dispatchEvent(new CustomEvent('izilive:open-popup', {
        detail: popupKey ? { key: popupKey } : { id: String(popupId) },
      }))
    }
    const popupLabel = label || children
    if (appearance === 'inline') {
      return <button type="button" className={cn(className)} onClick={handlePopupClick}>{popupLabel}</button>
    }
    return <Button type="button" className={className} size={sizeFromProps} variant={appearance} onClick={handlePopupClick}>{popupLabel}</Button>
  }

  const href =
    type === 'reference' && typeof reference?.value === 'object' && reference.value.slug
      ? `/${reference.value.slug}`
      : url

  if (!href || isLegacyAdminHref(href)) return null

  const size = appearance === 'link' ? 'clear' : sizeFromProps
  const newTabProps = newTab ? { rel: 'noopener noreferrer', target: '_blank' } : {}

  /* Ensure we don't break any styles set by richText */
  if (appearance === 'inline') {
    return (
      <Link className={cn(className)} href={href || url || ''} {...newTabProps}>
        {label && label}
        {children && children}
      </Link>
    )
  }

  return (
    <Button asChild className={className} size={size} variant={appearance}>
      <Link className={cn(className)} href={href || url || ''} {...newTabProps}>
        {label && label}
        {children && children}
      </Link>
    </Button>
  )
}
