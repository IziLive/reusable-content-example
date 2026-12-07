'use client'

import React from 'react'
import { useForm } from '@payloadcms/ui'
import { useAllFormFields } from '@payloadcms/ui'

const appearancePaths = [
  'appearance.default.backgroundColor',
  'appearance.default.backgroundOpacity',
  'appearance.default.textColor',
  'appearance.default.hoverColor',
  'appearance.default.iconColor',
  'appearance.default.logoColor',
  'appearance.default.submenuBackgroundColor',
  'appearance.default.submenuBackgroundOpacity',
  'appearance.default.submenuTextColor',
]

export const ResetHeaderSettings: React.FC = () => {
  const [, dispatchFields] = useAllFormFields()
  const { submit } = useForm()

  const resetSettings = () => {
    const confirmed = window.confirm(
      'Remove all custom header appearance settings and restore the active theme defaults, including the High Impact Hero defaults? The menu position and selected navigation menu will remain unchanged.',
    )

    if (!confirmed) return

    // Update both current and initial values so the admin form visibly clears each override.
    dispatchFields({
      type: 'UPDATE',
      path: 'hideOnScroll',
      value: false,
    })

    appearancePaths.forEach((path) => {
      dispatchFields({
        type: 'UPDATE',
        path,
        value: null,
      })
    })

    // Let the form reducer apply the reset before submitting the updated values.
    window.requestAnimationFrame(() => {
      void submit()
    })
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
