'use client'

import React from 'react'
import { useAllFormFields } from '@payloadcms/ui'

export const ResetHeaderSettings: React.FC = () => {
  const [, dispatchFields] = useAllFormFields()

  const resetSettings = () => {
    const confirmed = window.confirm(
      'Remove all custom header appearance settings and restore the active theme defaults, including the High Impact Hero defaults? The menu position and selected navigation menu will remain unchanged.',
    )

    if (!confirmed) return

    dispatchFields({ type: 'UPDATE', path: 'hideOnScroll', value: false })

    // Null means "no custom override": the header and Hero use their own theme defaults.
    dispatchFields({ type: 'UPDATE', path: 'appearance.default.backgroundColor', value: null })
    dispatchFields({ type: 'UPDATE', path: 'appearance.default.backgroundOpacity', value: null })
    dispatchFields({ type: 'UPDATE', path: 'appearance.default.textColor', value: null })
    dispatchFields({ type: 'UPDATE', path: 'appearance.default.hoverColor', value: null })
    dispatchFields({ type: 'UPDATE', path: 'appearance.default.iconColor', value: null })
    dispatchFields({ type: 'UPDATE', path: 'appearance.default.logoColor', value: null })
    dispatchFields({ type: 'UPDATE', path: 'appearance.default.submenuBackgroundColor', value: null })
    dispatchFields({ type: 'UPDATE', path: 'appearance.default.submenuBackgroundOpacity', value: null })
    dispatchFields({ type: 'UPDATE', path: 'appearance.default.submenuTextColor', value: null })
  }

  return (
    <div className="field-type">
      <button className="btn btn--style-secondary" onClick={resetSettings} type="button">
        Reset header settings
      </button>
      <p className="field-description">
        Removes custom colors and transparency so the active theme and the High Impact Hero
        use their built-in defaults. Menu position and navigation are not changed. Save the
        Header global after resetting.
      </p>
    </div>
  )
}
