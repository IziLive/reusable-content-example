'use client'

import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

type PopupButton = {
  id?: string | null
  label?: string | null
  action?: 'link' | 'close' | 'openPopup' | null
  url?: string | null
  targetPopup?: string | number | { id?: string | number } | null
  appearance?: 'primary' | 'secondary' | null
}

type Popup = {
  id: string | number
  heading?: string | null
  message?: string | null
  trigger?: 'load' | 'delay' | 'exitIntent' | 'manual' | null
  delaySeconds?: number | null
  frequency?: 'always' | 'session' | 'daily' | null
  buttonLabel?: string | null
  buttonUrl?: string | null
  buttons?: PopupButton[] | null
  image?: { url?: string | null; alt?: string | null } | number | null
  imagePosition?: 'top' | 'left' | 'right' | null
  imageWidth?: number | null
  imageHeight?: number | null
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

function getRelationId(value: PopupButton['targetPopup']) {
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  return value?.id == null ? null : String(value.id)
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
  const imageWidth = Math.min(80, Math.max(20, active.imageWidth ?? 40))
  const imageHeight = Math.min(80, Math.max(20, active.imageHeight ?? 40))
  const isSideImage = active.imagePosition === 'left' || active.imagePosition === 'right'
  const buttons = active.buttons?.length
    ? active.buttons
    : active.buttonLabel
      ? [{ label: active.buttonLabel, action: 'link' as const, url: active.buttonUrl, appearance: 'primary' as const }]
      : []

  if (typeof document === 'undefined') return null

  const handleButton = (button: PopupButton) => {
    if (button.action === 'close') {
      setActive(null)
      return
    }
    if (button.action === 'openPopup') {
      const targetId = getRelationId(button.targetPopup)
      const target = popups.find((popup) => String(popup.id) === targetId)
      if (target) setActive(target)
    }
  }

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
        <button type="button" className="popup-display__x" aria-label="Закрыть" onClick={() => setActive(null)}><span className="popup-display__x-icon">×</span></button>
        {image?.url && (
          <img
            className="popup-display__image"
            src={image.url}
            alt={image.alt || ''}
            style={isSideImage ? { '--popup-image-width': `${imageWidth}%` } as React.CSSProperties : active.imagePosition === 'top' ? { '--popup-image-height': `${imageHeight}vh` } as React.CSSProperties : undefined}
          />
        )}
        <div
          className="popup-display__content"
          style={image?.url && isSideImage ? { '--popup-image-width': `${imageWidth}%` } as React.CSSProperties : undefined}
        >
          <h2 id="popup-display-title">{active.heading}</h2>
          {active.message && <p>{active.message}</p>}
          {buttons.length > 0 && (
            <div className="popup-display__actions">
              {buttons.map((button, index) => {
                const label = button.label?.trim()
                if (!label) return null
                const url = button.url?.trim()
                const validLink = Boolean(url && (
                  (url.startsWith('http://') || url.startsWith('https://')) ||
                  (url.startsWith('/') && !url.startsWith('//'))
                ))
                const className = `popup-display__button popup-display__button--${button.appearance === 'secondary' ? 'secondary' : 'primary'}`

                if (button.action === 'link' && validLink && url) {
                  const external = url.startsWith('http://') || url.startsWith('https://')
                  return (
                    <a key={button.id || index} className={className} href={url} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                      {label}
                    </a>
                  )
                }

                if (button.action === 'close' || button.action === 'openPopup') {
                  return (
                    <button key={button.id || index} type="button" className={className} onClick={() => handleButton(button)}>
                      {label}
                    </button>
                  )
                }

                return null
              })}
            </div>
          )}
        </div>
      </section>
    </div>,
    document.body,
  )
}
