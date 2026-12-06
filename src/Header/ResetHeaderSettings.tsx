'use client'

import React from 'react'
import { useAllFormFields } from '@payloadcms/ui'

export const ResetHeaderSettings: React.FC = () => {
  const [, dispatchFields] = useAllFormFields()

  const resetSettings = () => {
    const confirmed = window.confirm(
      'Reset header appearance and behavior to the default settings? The selected navigation menu and its items will remain unchanged.',
    )

    if (!confirmed) return

    dispatchFields({ type: 'UPDATE', path: 'menuAlignment', value: 'left' })
    dispatchFields({ type: 'UPDATE', path: 'hideOnScroll', value: false })

    dispatchFields({ type: 'UPDATE', path: 'appearance.default.backgroundColor', value: '#ffffff' })
    dispatchFields({ type: 'UPDATE', path: 'appearance.default.backgroundOpacity', value: 0 })
    dispatchFields({ type: 'UPDATE', path: 'appearance.default.textColor', value: null })
    dispatchFields({ type: 'UPDATE', path: 'appearance.default.hoverColor', value: null })
    dispatchFields({ type: 'UPDATE', path: 'appearance.default.iconColor', value: null })
    dispatchFields({ type: 'UPDATE', path: 'appearance.default.logoColor', value: null })
    dispatchFields({ type: 'UPDATE', path: 'appearance.default.submenuBackgroundColor', value: null })
    dispatchFields({ type: 'UPDATE', path: 'appearance.default.submenuBackgroundOpacity', value: 0 })
    dispatchFields({ type: 'UPDATE', path: 'appearance.default.submenuTextColor', value: null })
  }

  return (
    <div className="field-type">
      <button className="btn btn--style-secondary" onClick={resetSettings} type="button">
        Reset header settings
      </button>
      <p className="field-description">
        Restores the default colors, transparency, menu alignment, and scroll behavior.
        The selected navigation menu and its items are not changed. Save the Header global
        after resetting to apply the changes.
      </p>
    </div>
  )
}
