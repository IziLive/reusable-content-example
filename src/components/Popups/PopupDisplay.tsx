'use client'

import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

type Popup = {
  id: string | number
  heading?: string | null
  message?: string | null
  trigger?: 'load' | 'delay' | 'exitIntent' | 'manual' | null
  delaySeconds?: number | null
  frequency?: 'always' | 'session' | 'daily' | null
  buttonLabel?: string | null
  buttonUrl?: string | null
  closeLabel?: string | null
  image?: { url?: string | null; alt?: string | null } | number | null
  imagePosition?: 'top' | 'left' | 'right' | null
}

const EVENT_NAME = 'izilive:open-popup'

function canShow(popup: Popup) {
  if (popup.frequency === 'always') return true
  try {
    const key = `izilive-popup-${popup.id}`
    if (popup.frequency === 'daily') {
      const lastShown = localStorage.getItem(key)
      return !lastShown || Date.now() - Number(lastShown) >= 24 * 60 * 60 * 1000
    }
    return !sessionStorage.getItem(key)
  } catch {
    return true
  }
}

function rememberShown(popup: Popup) {
  if (popup.frequency === 'always') return
  const key = `izilive-popup-${popup.id}`
  try {
    if (popup.frequency === 'daily') localStorage.setItem(key, String(Date.now()))
    else sessionStorage.setItem(key, '1')
  } catch {
    // Storage can be unavailable in private browsing; the popup still works for this visit.
  }
}

export function PopupDisplay({ popups }: { popups: Popup[] }) {
  const [active, setActive] = useState<Popup | null>(null)

  useEffect(() => {
    if (!popups.length) return
    let opened = false
    const open = (popup: Popup) => {
      if (opened || !canShow(popup)) return
      opened = true
      rememberShown(popup)
      setActive(popup)
    }

    const loadPopup = popups.find((popup) => popup.trigger === 'load')
    const delayedPopup = popups.find((popup) => popup.trigger === 'delay')
    const exitPopup = popups.find((popup) => popup.trigger === 'exitIntent')
    const manualPopups = popups.filter((popup) => popup.trigger === 'manual')
    const timers: number[] = []

    if (loadPopup) timers.push(window.setTimeout(() => open(loadPopup), 300))
    if (delayedPopup) {
      timers.push(window.setTimeout(() => open(delayedPopup), Math.max(1, delayedPopup.delaySeconds || 5) * 1000))
    }

    const onMouseLeave = (event: MouseEvent) => {
      if (event.clientY <= 0 && exitPopup && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
        open(exitPopup)
      }
    }
    const onManual = (event: Event) => {
      const id = (event as CustomEvent<{ id?: string }>).detail?.id
      const popup = manualPopups.find((item) => String(item.id) === id)
      if (popup) open(popup)
    }
    const onTriggerClick = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Element)) return
      const trigger = target.closest<HTMLElement>('[data-popup-trigger]')
      const id = trigger?.dataset.popupTrigger
      const popup = manualPopups.find((item) => String(item.id) === id)
      if (popup) {
        event.preventDefault()
        open(popup)
      }
    }

    document.addEventListener('mouseout', onMouseLeave)
    document.addEventListener('click', onTriggerClick)
    window.addEventListener(EVENT_NAME, onManual)
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer))
      document.removeEventListener('mouseout', onMouseLeave)
      document.removeEventListener('click', onTriggerClick)
      window.removeEventListener(EVENT_NAME, onManual)
    }
  }, [popups])

  if (!active) return null

  const image = typeof active.image === 'object' && active.image ? active.image : null
  const safeUrl = active.buttonUrl?.trim()
  const isExternal = Boolean(safeUrl && (safeUrl.startsWith('https://') || safeUrl.startsWith('http://')))
  const isInternal = Boolean(safeUrl && safeUrl.startsWith('/') && !safeUrl.startsWith('//'))

  if (typeof document === 'undefined') return null

  return createPortal(
    <div className="popup-display" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) setActive(null)
    }}>
      <section
        className={`popup-display__dialog${image?.url ? ` popup-display__dialog--image-${active.imagePosition || 'top'}` : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="popup-display-title"
      >
        <button type="button" className="popup-display__x" aria-label="Закрыть" onClick={() => setActive(null)}>×</button>
        {image?.url && <img className="popup-display__image" src={image.url} alt={image.alt || ''} />}
        <div className="popup-display__content">
          <h2 id="popup-display-title">{active.heading}</h2>
          {active.message && <p>{active.message}</p>}
          <div className="popup-display__actions">
            {safeUrl && (isExternal || isInternal) && active.buttonLabel && (
              <a className="popup-display__primary" href={safeUrl} {...(isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                {active.buttonLabel}
              </a>
            )}
            <button type="button" className="popup-display__close" onClick={() => setActive(null)}>
              {active.closeLabel || 'Закрыть'}
            </button>
          </div>
        </div>
      </section>
    </div>,
    document.body,
  )
}
