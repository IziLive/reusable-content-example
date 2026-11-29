'use client'

import React, { useEffect, useMemo, useState } from 'react'

export interface VerticalNavigationEntry {
  id: string
  label: string
  anchor: string
  content: React.ReactNode
  children: VerticalNavigationEntry[]
}

interface VerticalNavigationClientProps {
  items: VerticalNavigationEntry[]
  defaultActive?: string | null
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
}) => {
  const allItems = useMemo(() => flattenItems(items), [items])
  const firstAnchor = allItems[0]?.anchor ?? ''
  const initialAnchor = allItems.some((item) => item.anchor === defaultActive)
    ? defaultActive || firstAnchor
    : firstAnchor
  const [activeAnchor, setActiveAnchor] = useState(initialAnchor)
  const [expanded, setExpanded] = useState<string[]>([])

  useEffect(() => {
    const syncFromHash = () => {
      const hash = readHash()
      if (hash && allItems.some((item) => item.anchor === hash)) {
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
  }, [allItems])

  useEffect(() => {
    const activeParent = items.find((item) =>
      item.children.some((child) => child.anchor === activeAnchor),
    )

    if (activeParent) {
      setExpanded((current) =>
        current.includes(activeParent.anchor) ? current : [...current, activeParent.anchor],
      )
    }
  }, [activeAnchor, items])

  const activeItem = allItems.find((item) => item.anchor === activeAnchor) ?? allItems[0]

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

  if (!items.length || !activeItem) return null

  const renderItems = (entries: VerticalNavigationEntry[], depth = 0) => (
    <ul className={depth > 0 ? 'mt-1 space-y-1 border-l pl-3' : 'space-y-1'}>
      {entries.map((item) => {
        const isActive = item.anchor === activeAnchor
        const hasChildren = item.children.length > 0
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
            {hasChildren && isExpanded && renderItems(item.children, depth + 1)}
          </li>
        )
      })}
    </ul>
  )

  return (
    <section className="vertical-navigation my-12 grid grid-cols-1 gap-6 md:grid-cols-[minmax(14rem,0.3fr)_minmax(0,1fr)] md:gap-8">
      <nav aria-label="Навигация по разделам" className="min-w-0 md:border-r md:pr-6">
        {renderItems(items)}
      </nav>
      <div className="vertical-navigation__content min-w-0" aria-live="polite">
        {activeItem.content}
      </div>
    </section>
  )
}
