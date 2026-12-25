'use client'

import React, { useEffect, useRef, useState } from 'react'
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
  trigger?: 'load' | 'delay' | 'exitIntent' | 'scroll' | 'idle' | 'manual' | null
  manualTriggerKey?: string | null
  delaySeconds?: number | null
  scrollPercent?: number | null
  idleSeconds?: number | null
  frequency?: 'always' | 'session' | 'daily' | null
  buttonLabel?: string | null
  buttonUrl?: string | null
  buttons?: PopupButton[] | null
  image?: { url?: string | null; alt?: string | null } | number | null
  imagePosition?: 'top' | 'left' | 'right' | null
  imageWidth?: number | null
  imageHeight?: number | null
  pageMode?: 'all' | 'include' | 'exclude' | null
  pages?: Array<string | number | { id?: string | number; slug?: string | null }> | null
  devices?: Array<'desktop' | 'tablet' | 'mobile'> | null
  priority?: number | null
  startAt?: string | null
  endAt?: string | null
  closeOnBackdrop?: boolean | null
  closeOnEscape?: boolean | null
}

const EVENT_NAME = 'izilive:open-popup'

function matchesConditions(popup: Popup) {
  const now = Date.now()
  const startAt = popup.startAt ? Date.parse(popup.startAt) : null
  const endAt = popup.endAt ? Date.parse(popup.endAt) : null

  if (startAt !== null && Number.isFinite(startAt) && now < startAt) return false
  if (endAt !== null && Number.isFinite(endAt) && now >= endAt) return false

  const selectedDevices = popup.devices
  if (selectedDevices?.length) {
    const isMobile = window.matchMedia('(max-width: 40rem)').matches
    const isTablet = !isMobile && window.matchMedia('(max-width: 64rem)').matches
    const currentDevice = isMobile ? 'mobile' : isTablet ? 'tablet' : 'desktop'
    if (!selectedDevices.includes(currentDevice)) return false
  }

  if (popup.pageMode === 'include' || popup.pageMode === 'exclude') {
    const currentPath = window.location.pathname.replace(/\/+$/, '') || '/'
    const selectedSlugs = (popup.pages || [])
      .map((page) => typeof page === 'object' && page ? page.slug : null)
      .filter((slug): slug is string => Boolean(slug))
    const matchesPage = selectedSlugs.some((slug) => {
      const pagePath = slug === 'home' ? '/' : `/${slug}`
      return currentPath === pagePath
    })

    if (popup.pageMode === 'include' && !matchesPage) return false
    if (popup.pageMode === 'exclude' && matchesPage) return false
  }

  return true
}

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
  const dialogRef = useRef<HTMLElement | null>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const lastOpenAtRef = useRef(0)

  useEffect(() => {
    if (!popups.length) return
    let opened = false
    const eligiblePopups = popups
      .filter(matchesConditions)
      .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))
    const open = (popup: Popup) => {
      if (opened || !canShow(popup) || Date.now() - lastOpenAtRef.current < 300) return
      opened = true
      lastOpenAtRef.current = Date.now()
      rememberShown(popup)
      setActive(popup)
    }

    const loadPopup = eligiblePopups.find((popup) => popup.trigger === 'load')
    const delayedPopup = eligiblePopups.find((popup) => popup.trigger === 'delay')
    const exitPopup = eligiblePopups.find((popup) => popup.trigger === 'exitIntent')
    const scrollPopup = eligiblePopups.find((popup) => popup.trigger === 'scroll')
    const idlePopup = eligiblePopups.find((popup) => popup.trigger === 'idle')
    const timers: number[] = []
    let idleTimer: number | undefined

    if (loadPopup) timers.push(window.setTimeout(() => open(loadPopup), 300))
    if (delayedPopup) {
      timers.push(window.setTimeout(() => open(delayedPopup), Math.max(1, delayedPopup.delaySeconds || 5) * 1000))
    }

    const getScrollProgress = () => {
      const scrollableHeight = document.documentElement.scrollHeight - window.innerHeight
      if (scrollableHeight <= 0) return 0
      return Math.min(100, Math.max(0, (window.scrollY / scrollableHeight) * 100))
    }
    const onScroll = () => {
      if (!scrollPopup || getScrollProgress() < Math.min(100, Math.max(1, scrollPopup.scrollPercent ?? 50))) return
      open(scrollPopup)
    }
    const resetIdleTimer = () => {
      if (!idlePopup || opened) return
      if (idleTimer !== undefined) window.clearTimeout(idleTimer)
      idleTimer = window.setTimeout(
        () => open(idlePopup),
        Math.min(3600, Math.max(1, idlePopup.idleSeconds ?? 30)) * 1000,
      )
    }

    const onMouseLeave = (event: MouseEvent) => {
      if (event.clientY <= 0 && exitPopup && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
        open(exitPopup)
      }
    }
    const openFromButton = (popup: Popup | undefined) => {
      if (!popup || !matchesConditions(popup) || !canShow(popup)) return
      lastOpenAtRef.current = Date.now()
      rememberShown(popup)
      setActive(popup)
    }
    const onManual = (event: Event) => {
      const detail = (event as CustomEvent<{ id?: string; key?: string }>).detail
      const id = detail?.id
      const key = detail?.key
      if (id) {
        openFromButton(popups.find((item) => String(item.id) === String(id)))
        return
      }
      if (key) {
        openFromButton(popups.find((item) => item.trigger === 'manual' && item.manualTriggerKey === key))
      }
    }
    const onTriggerClick = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Element)) return
      const trigger = target.closest<HTMLElement>('[data-popup-trigger]')
      const id = trigger?.dataset.popupTrigger
      if (!id) return
      const popup = popups.find((item) => String(item.id) === String(id) || (item.trigger === 'manual' && item.manualTriggerKey === id))
      if (popup) {
        event.preventDefault()
        openFromButton(popup)
      }
    }

    const activityEvents: Array<keyof WindowEventMap> = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart']
    if (scrollPopup) window.addEventListener('scroll', onScroll, { passive: true })
    if (idlePopup) {
      resetIdleTimer()
      activityEvents.forEach((eventName) => window.addEventListener(eventName, resetIdleTimer, { passive: true }))
    }
    document.addEventListener('mouseout', onMouseLeave)
    document.addEventListener('click', onTriggerClick)
    window.addEventListener(EVENT_NAME, onManual)
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer))
      if (idleTimer !== undefined) window.clearTimeout(idleTimer)
      if (scrollPopup) window.removeEventListener('scroll', onScroll)
      if (idlePopup) activityEvents.forEach((eventName) => window.removeEventListener(eventName, resetIdleTimer))
      document.removeEventListener('mouseout', onMouseLeave)
      document.removeEventListener('click', onTriggerClick)
      window.removeEventListener(EVENT_NAME, onManual)
    }
  }, [popups])

  useEffect(() => {
    if (!active) return

    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const focusableSelector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    const focusFirst = () => {
      const first = dialogRef.current?.querySelector<HTMLElement>(focusableSelector)
      ;(first || dialogRef.current)?.focus()
    }
    const focusTimer = window.setTimeout(focusFirst, 0)

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && active.closeOnEscape !== false) {
        event.preventDefault()
        setActive(null)
        return
      }
      if (event.key !== 'Tab' || !dialogRef.current) return

      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(focusableSelector))
        .filter((element) => element.offsetWidth > 0 || element.offsetHeight > 0)
      if (!focusable.length) {
        event.preventDefault()
        dialogRef.current.focus()
        return
      }

      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && (document.activeElement === first || !dialogRef.current.contains(document.activeElement))) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (document.activeElement === last || !dialogRef.current.contains(document.activeElement))) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(focusTimer)
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      previousFocusRef.current?.focus()
    }
  }, [active])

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
      if (target && matchesConditions(target) && canShow(target) && String(target.id) !== String(active.id)) {
        rememberShown(target)
        lastOpenAtRef.current = Date.now()
        setActive(target)
      }
    }
  }

  return createPortal(
    <div className="popup-display" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && active.closeOnBackdrop !== false) setActive(null)
    }}>
      <section
        ref={dialogRef}
        className={`popup-display__dialog${image?.url ? ` popup-display__dialog--image-${active.imagePosition || 'top'}` : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="popup-display-title"
        tabIndex={-1}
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
