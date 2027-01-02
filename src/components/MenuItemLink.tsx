'use client'

import React from 'react'
import Link from 'next/link'
import type { NavigationMenu } from '@/payload-types'
import { isLegacyAdminHref } from '@/utilities/isLegacyAdminHref'

type MenuItem = NonNullable<NavigationMenu['items']>[number]
type PopupMenuItem = Omit<MenuItem, 'linkType'> & {
  linkType?: MenuItem['linkType'] | 'popup'
  popup?: string | number | { id?: string | number; manualTriggerKey?: string | null } | null
}

const getMenuItemHref = (item: MenuItem): string | null => {
  if (item.linkType === 'custom') return item.url && !isLegacyAdminHref(item.url) ? item.url : null
  if (item.linkType !== 'reference' || !item.reference) return null
  const { relationTo, value } = item.reference
  if (typeof value !== 'object' || value === null) return null
  const href = item.isHome ? '/' : relationTo === 'categories' ? `/category/${value.slug}` : `/${value.slug}`
  return isLegacyAdminHref(href) ? null : href
}

export const MenuItemLink: React.FC<{ item: MenuItem; className: string }> = ({ item, className }) => {
  if (item.linkType === 'cookieSettings') {
    return (
      <button
        type="button"
        className={className}
        onClick={() => window.dispatchEvent(new CustomEvent('izilive:open-cookie-settings'))}
      >
        {item.label}
      </button>
    )
  }
  const popupItem = item as PopupMenuItem
  const popup = popupItem.popup
  const popupId = typeof popup === 'object' && popup ? popup.id : popup
  if (popupItem.linkType === 'popup' && popupId != null) {
    const popupKey = typeof popup === 'object' && popup ? popup.manualTriggerKey : null
    return (
      <button type="button" className={className} onClick={() => window.dispatchEvent(new CustomEvent('izilive:open-popup', {
        detail: popupKey ? { key: popupKey } : { id: String(popupId) },
      }))}>
        {item.label}
      </button>
    )
  }
  const href = getMenuItemHref(item)
  return href ? <Link href={href} className={className}>{item.label}</Link> : <span className={className}>{item.label}</span>
}
