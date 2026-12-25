'use client'

import React, { useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'

import { useTheme } from '@/providers/Theme'

export const ThemeToggle: React.FC = () => {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const isDark = theme === 'dark'

  return (
    <button
      type="button"
      aria-label={mounted ? (isDark ? 'Switch to light theme' : 'Switch to dark theme') : 'Переключить тему'}
      title={mounted ? (isDark ? 'Switch to light theme' : 'Switch to dark theme') : 'Переключить тему'}
      onClick={() => {
        if (mounted) setTheme(isDark ? 'light' : 'dark')
      }}
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-primary hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      {mounted && isDark ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
    </button>
  )
}
