'use client'

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

export interface VerticalNavigationEntry {
  id: string
  type: 'link' | 'faq'
  label: string
  anchor: string
  content: React.ReactNode
  answer: React.ReactNode
  children: VerticalNavigationEntry[]
}

interface VerticalNavigationClientProps {
  items: VerticalNavigationEntry[]
  defaultActive?: string | null
  accordionMode?: 'single' | 'multiple' | null
}

const flattenItems = (items: VerticalNavigationEntry[]): VerticalNavigationEntry[] =>
  items.flatMap((item) => [item, ...flattenItems(item.children)])

const readHash = () => {
  if (typeof window === 'undefined' || !window.location.hash) return null

  try {
    return decodeURIComponent(window.location.hash.slice(1))
  } catch {
    return window.location.hash.slice(1)
  }
}

export const VerticalNavigationClient: React.FC<VerticalNavigationClientProps> = ({
  items,
  defaultActive,
  accordionMode = 'single',
}) => {
  const allItems = useMemo(() => flattenItems(items), [items])
  const linkItems = allItems.filter((item) => item.type === 'link')
  const faqItems = allItems.filter((item) => item.type === 'faq')
  const firstAnchor = linkItems[0]?.anchor ?? ''
  const initialAnchor = linkItems.some((item) => item.anchor === defaultActive)
    ? defaultActive || firstAnchor
    : firstAnchor
  const [activeAnchor, setActiveAnchor] = useState(initialAnchor)
  const [expanded, setExpanded] = useState<string[]>([])
  const [openFaqItems, setOpenFaqItems] = useState<string[]>([])
  const pendingFaqScroll = useRef<{ element: HTMLButtonElement; top: number } | null>(null)

  useLayoutEffect(() => {
    const pending = pendingFaqScroll.current
    if (!pending) return

    pendingFaqScroll.current = null
    if (!pending.element.isConnected) return

    const topAfterUpdate = pending.element.getBoundingClientRect().top
    const scrollDelta = topAfterUpdate - pending.top

    if (Math.abs(scrollDelta) > 1) {
      window.scrollBy({ top: scrollDelta, behavior: 'auto' })
    }
  }, [openFaqItems])

  useEffect(() => {
    const syncFromHash = () => {
      const hash = readHash()
      if (hash && linkItems.some((item) => item.anchor === hash)) {
        setActiveAnchor(hash)
      }
    }

    syncFromHash()
    window.addEventListener('hashchange', syncFromHash)
    window.addEventListener('popstate', syncFromHash)

    return () => {
      window.removeEventListener('hashchange', syncFromHash)
      window.removeEventListener('popstate', syncFromHash)
    }
  }, [linkItems])

  useEffect(() => {
    const activeParent = items.find((item) =>
      item.children.some((child) => child.type === 'link' && child.anchor === activeAnchor),
    )

    if (activeParent) {
      setExpanded((current) =>
        current.includes(activeParent.anchor) ? current : [...current, activeParent.anchor],
      )
    }
  }, [activeAnchor, items])

  const activeItem = linkItems.find((item) => item.anchor === activeAnchor)

  const selectItem = (anchor: string) => {
    setActiveAnchor(anchor)

    if (typeof window !== 'undefined') {
      window.history.pushState(
        null,
        '',
        `${window.location.pathname}${window.location.search}#${encodeURIComponent(anchor)}`,
      )
    }
  }

  const toggleExpanded = (anchor: string) => {
    setExpanded((current) =>
      current.includes(anchor)
        ? current.filter((item) => item !== anchor)
        : [...current, anchor],
    )
  }

  const toggleFaq = (id: string, event: React.MouseEvent<HTMLButtonElement>) => {
    pendingFaqScroll.current = {
      element: event.currentTarget,
      top: event.currentTarget.getBoundingClientRect().top,
    }

    setOpenFaqItems((current) => {
      if (current.includes(id)) {
        return current.filter((item) => item !== id)
      }

      return accordionMode === 'multiple' ? [...current, id] : [id]
    })
  }

  const renderItems = (entries: VerticalNavigationEntry[], depth = 0): React.ReactNode => {
    const linkEntries = entries.filter((item) => item.type === 'link')
    if (!linkEntries.length) return null

    return (
      <ul className={depth > 0 ? 'mt-1 space-y-1 border-l pl-3' : 'space-y-1'}>
        {linkEntries.map((item) => {
          const isActive = item.anchor === activeAnchor
          const linkChildren = item.children.filter((child) => child.type === 'link')
          const hasChildren = linkChildren.length > 0
          const isExpanded = expanded.includes(item.anchor)

          return (
            <li key={item.id}>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => selectItem(item.anchor)}
                  aria-current={isActive ? 'page' : undefined}
                  className={[
                    'min-w-0 flex-1 rounded-md px-3 py-2 text-left text-sm transition-colors',
                    isActive
                      ? 'bg-primary/10 font-semibold text-primary'
                      : 'text-foreground hover:bg-muted',
                  ].join(' ')}
                >
                  {item.label}
                </button>
                {hasChildren && (
                  <button
                    type="button"
                    onClick={() => toggleExpanded(item.anchor)}
                    aria-label={isExpanded ? `Свернуть: ${item.label}` : `Раскрыть: ${item.label}`}
                    aria-expanded={isExpanded}
                    className="rounded-md px-2 py-2 text-sm text-muted-foreground hover:bg-muted"
                  >
                    <span aria-hidden="true">{isExpanded ? '−' : '+'}</span>
                  </button>
                )}
              </div>
              {hasChildren && isExpanded && renderItems(linkChildren, depth + 1)}
            </li>
          )
        })}
      </ul>
    )
  }

  if (!items.length || (!linkItems.length && !faqItems.length)) return null

  const hasNavigation = linkItems.length > 0

  return (
    <section
      className={[
        'vertical-navigation my-12 grid grid-cols-1 gap-6',
        hasNavigation ? 'md:grid-cols-[minmax(14rem,0.3fr)_minmax(0,1fr)] md:gap-8' : '',
      ].join(' ')}
    >
      {hasNavigation && (
        <nav aria-label="Навигация по разделам" className="min-w-0 md:border-r md:pr-6">
          {renderItems(items)}
        </nav>
      )}
      <div className="vertical-navigation__content min-w-0" aria-live="polite">
        {activeItem?.content}
        {faqItems.length > 0 && (
          <div className="vertical-navigation__faq space-y-3">
            {faqItems.map((item, index) => {
              const isOpen = openFaqItems.includes(item.id)
              const answerId = `vertical-navigation-answer-${index}`

              return (
                <section key={item.id} className="border-b border-border">
                  <h3 className="m-0">
                    <button
                      type="button"
                      id={`vertical-navigation-question-${index}`}
                      aria-expanded={isOpen}
                      aria-controls={answerId}
                      onClick={(event) => toggleFaq(item.id, event)}
                      className="flex w-full items-center justify-between gap-4 py-4 text-left font-semibold text-foreground hover:text-primary"
                    >
                      <span>{item.label}</span>
                      <span aria-hidden="true" className="shrink-0 text-xl">
                        {isOpen ? '−' : '+'}
                      </span>
                    </button>
                  </h3>
                  {isOpen && (
                    <div
                      id={answerId}
                      role="region"
                      aria-labelledby={`vertical-navigation-question-${index}`}
                      className="vertical-navigation__faq-answer pb-5"
                    >
                      {item.answer}
                    </div>
                  )}
                </section>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
