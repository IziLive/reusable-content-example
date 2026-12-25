'use client'

import { ArrowUp } from 'lucide-react'
import React, { useEffect, useState } from 'react'

const SCROLL_THRESHOLD = 400

export function BackToTop() {
  const [isVisible, setIsVisible] = useState(false)
  const [isFooterVisible, setIsFooterVisible] = useState(false)

  useEffect(() => {
    const updateVisibility = () => {
      setIsVisible(window.scrollY > SCROLL_THRESHOLD)
    }

    updateVisibility()
    window.addEventListener('scroll', updateVisibility, { passive: true })

    return () => {
      window.removeEventListener('scroll', updateVisibility)
    }
  }, [])

  useEffect(() => {
    const footer = document.querySelector('.site-footer')
    if (!footer) return

    const observer = new IntersectionObserver(
      ([entry]) => setIsFooterVisible(entry.isIntersecting),
      { threshold: 0 },
    )

    observer.observe(footer)
    return () => observer.disconnect()
  }, [])

  const shouldShow = isVisible && !isFooterVisible

  const scrollToTop = () => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    })
  }

  return (
    <button
      type="button"
      aria-label="Наверх"
      aria-hidden={!shouldShow}
      tabIndex={shouldShow ? 0 : -1}
      title="Наверх"
      onClick={scrollToTop}
      className={`fixed bottom-6 right-6 z-40 hidden size-11 items-center justify-center rounded-full border border-border bg-card text-card-foreground shadow-lg transition-[opacity,transform] duration-300 ease-in-out motion-reduce:transition-none hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:inline-flex ${shouldShow ? 'scale-100 opacity-100' : 'pointer-events-none scale-90 opacity-0'}`}
    >
      <ArrowUp size={20} aria-hidden="true" />
    </button>
  )
}
