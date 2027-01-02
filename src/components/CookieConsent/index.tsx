'use client'

import React, { useCallback, useEffect, useState } from 'react'

type Consent = {
  necessary: true
  analytics: boolean
  marketing: boolean
  updatedAt: string
  policyRevision: string
}

type BannerLink = {
  label?: string | null
  url?: string | null
}

export type CookieSettingsData = {
  analyticsEnabled?: boolean | null
  marketingEnabled?: boolean | null
  bannerTitle?: string | null
  bannerDescription?: string | null
  bannerLinks?: BannerLink[] | null
  bannerPosition?: 'top' | 'bottom' | null
  bannerAlignment?: 'left' | 'center' | 'right' | null
  bannerLayout?: 'vertical' | 'horizontal' | null
  bannerCardWidth?: number | null

  bannerWidth?: number | null
  bannerPadding?: number | null
  bannerRadius?: number | null
  bannerGap?: number | null

  showAcceptAllButton?: boolean | null
  showConfigureButton?: boolean | null
  showSaveButton?: boolean | null
  showRejectButton?: boolean | null
  showReopenButton?: boolean | null
  showBannerCloseButton?: boolean | null
  showSettingsCloseButton?: boolean | null

  settingsTitle?: string | null
  settingsDescription?: string | null
  necessaryLabel?: string | null
  necessaryDescription?: string | null
  analyticsLabel?: string | null
  analyticsDescription?: string | null
  marketingLabel?: string | null
  marketingDescription?: string | null

  acceptAllLabel?: string | null
  configureLabel?: string | null
  saveLabel?: string | null
  rejectLabel?: string | null
  reopenLabel?: string | null

  bannerTitleSize?: number | null
  bannerTextSize?: number | null
  bannerLinkSize?: number | null
  settingsTitleSize?: number | null
  settingsDescriptionSize?: number | null
  categoryTitleSize?: number | null
  categoryDescriptionSize?: number | null
  buttonTextSize?: number | null
  reopenTextSize?: number | null

  dialogWidth?: number | null
  dialogMaxHeight?: number | null
  dialogPadding?: number | null
  dialogRadius?: number | null
}

const STORAGE_KEY = 'izilive-cookie-consent-v1'
const OPEN_SETTINGS_EVENT = 'izilive:open-cookie-settings'

function readConsent(policyRevision: string | null): Consent | null {
  if (!policyRevision) return null

  try {
    const value = localStorage.getItem(STORAGE_KEY)
    if (!value) return null

    const parsed = JSON.parse(value) as Partial<Consent>

    if (
      typeof parsed.analytics !== 'boolean' ||
      typeof parsed.marketing !== 'boolean' ||
      parsed.policyRevision !== policyRevision
    ) {
      return null
    }

    return {
      necessary: true,
      analytics: parsed.analytics,
      marketing: parsed.marketing,
      updatedAt: parsed.updatedAt || '',
      policyRevision,
    }
  } catch {
    return null
  }
}

function isSafeLink(url: string): boolean {
  return (url.startsWith('/') && !url.startsWith('//')) || /^https:\/\//i.test(url)
}

function loadAnalytics(marketingConsent: boolean) {
  const metrikaID = process.env.NEXT_PUBLIC_YANDEX_METRIKA_ID
  const gaID = process.env.NEXT_PUBLIC_GA_ID

  if (metrikaID && !document.querySelector('[data-cookie-script="yandex-metrika"]')) {
    const script = document.createElement('script')
    script.async = true
    script.dataset.cookieScript = 'yandex-metrika'
    script.text = `(function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();for(var j=0;j<document.scripts.length;j++){if(document.scripts[j].src===r)return;}k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})(window,document,'script','https://mc.yandex.ru/metrika/tag.js','ym');ym(${JSON.stringify(metrikaID)},'init',{clickmap:true,trackLinks:true,accurateTrackBounce:true,webvisor:false});`
    document.head.appendChild(script)
  }

  if (gaID && !document.querySelector('[data-cookie-script="google-analytics"]')) {
    const script = document.createElement('script')
    script.async = true
    script.dataset.cookieScript = 'google-analytics'
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaID)}`
    document.head.appendChild(script)

    const inline = document.createElement('script')
    inline.dataset.cookieScript = 'google-analytics-config'
    inline.text = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});gtag('consent','update',{analytics_storage:'granted',ad_storage:${marketingConsent ? "'granted'" : "'denied'"},ad_user_data:${marketingConsent ? "'granted'" : "'denied'"},ad_personalization:${marketingConsent ? "'granted'" : "'denied'"}});gtag('js',new Date());gtag('config',${JSON.stringify(gaID)});`
    document.head.appendChild(inline)
  }
}

export function CookieConsent({ settings }: { settings: CookieSettingsData }) {
  const analyticsEnabled = settings.analyticsEnabled !== false
  const marketingEnabled = settings.marketingEnabled !== false

  const [consentState, setConsentState] = useState<{ consent: Consent | null; ready: boolean }>({
    consent: null,
    ready: false,
  })
  const consent = consentState.consent
  const [policyRevision, setPolicyRevision] = useState<string | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [analytics, setAnalytics] = useState(analyticsEnabled)
  const [marketing, setMarketing] = useState(marketingEnabled)
  const [bannerDismissed, setBannerDismissed] = useState(false)

  useEffect(() => {
    let cancelled = false

    const initializeConsent = async () => {
      let revision: string | null = null

      try {
        const response = await fetch('/api/privacy-policy-revision', {
          cache: 'no-store',
        })

        if (!response.ok) {
          throw new Error(`Не удалось проверить версию политики: HTTP ${response.status}`)
        }

        const data = (await response.json()) as { revision?: unknown }

        if (typeof data.revision !== 'string' || !data.revision) {
          throw new Error('API вернул некорректную версию политики')
        }

        revision = data.revision
      } catch (error) {
        console.error('Cookie consent: проверка политики не выполнена', error)
      }

      if (cancelled) return

      setPolicyRevision(revision)

      const stored = readConsent(revision)
      const saved = stored
        ? {
            ...stored,
            analytics: analyticsEnabled && stored.analytics,
            marketing: marketingEnabled && stored.marketing,
          }
        : null

      if (saved?.analytics) loadAnalytics(saved.marketing)
      setConsentState({ consent: saved, ready: true })

      const handleOpenSettings = () => {
        const current = readConsent(revision)
        setAnalytics(analyticsEnabled && (current?.analytics ?? true))
        setMarketing(marketingEnabled && (current?.marketing ?? true))
        setSettingsOpen(true)
      }

      window.addEventListener(OPEN_SETTINGS_EVENT, handleOpenSettings)

      cleanup = () => {
        window.removeEventListener(OPEN_SETTINGS_EVENT, handleOpenSettings)
      }
    }

    let cleanup = () => {}
    void initializeConsent()

    return () => {
      cancelled = true
      cleanup()
    }
  }, [analyticsEnabled, marketingEnabled])

  const save = useCallback((nextAnalytics: boolean, nextMarketing: boolean) => {
    const effectiveAnalytics = analyticsEnabled && nextAnalytics
    const effectiveMarketing = marketingEnabled && nextMarketing
    const previousAnalytics = consent?.analytics ?? false

    const next: Consent = {
      necessary: true,
      analytics: effectiveAnalytics,
      marketing: effectiveMarketing,
      updatedAt: new Date().toISOString(),
      policyRevision: policyRevision ?? '',
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    setConsentState({ consent: next, ready: true })
    setSettingsOpen(false)
    setBannerDismissed(false)

    const metrikaID = process.env.NEXT_PUBLIC_YANDEX_METRIKA_ID
    const gaID = process.env.NEXT_PUBLIC_GA_ID
    const gtag = (window as Window & { gtag?: (...args: unknown[]) => void }).gtag

    if (effectiveAnalytics && !previousAnalytics) {
      loadAnalytics(effectiveMarketing)
      return
    }

    if (previousAnalytics && !effectiveAnalytics) {
      if (gtag && gaID) {
        gtag('consent', 'update', {
          analytics_storage: 'denied',
          ad_storage: 'denied',
          ad_user_data: 'denied',
          ad_personalization: 'denied',
        })
      }
      if (metrikaID) {
        ;(window as unknown as Record<string, unknown>)[`disableYaCounter${metrikaID}`] = true
      }
      window.location.reload()
      return
    }

    if (effectiveAnalytics && gtag && gaID) {
      const granted = effectiveMarketing ? 'granted' : 'denied'
      gtag('consent', 'update', {
        analytics_storage: 'granted',
        ad_storage: granted,
        ad_user_data: granted,
        ad_personalization: granted,
      })
    }
  }, [analyticsEnabled, marketingEnabled, consent?.analytics, policyRevision])

  const openSettings = () => {
    setAnalytics(analyticsEnabled && (consent?.analytics ?? true))
    setMarketing(marketingEnabled && (consent?.marketing ?? true))
    setSettingsOpen(true)
  }

  const text = {
    bannerTitle: settings.bannerTitle || 'Мы используем файлы cookie',
    bannerDescription: settings.bannerDescription || '',
    settingsTitle: settings.settingsTitle || 'Настройки файлов cookie',
    settingsDescription: settings.settingsDescription || '',
    necessaryLabel: settings.necessaryLabel || 'Обязательные',
    necessaryDescription: settings.necessaryDescription || 'Работа сайта и безопасность',
    analyticsLabel: settings.analyticsLabel || 'Аналитика',
    analyticsDescription: settings.analyticsDescription || 'Яндекс Метрика и Google Analytics',
    marketingLabel: settings.marketingLabel || 'Реклама',
    marketingDescription: settings.marketingDescription || '',
    acceptAllLabel: settings.acceptAllLabel || 'Принять все',
    configureLabel: settings.configureLabel || 'Настроить',
    saveLabel: settings.saveLabel || 'Сохранить выбор',
    rejectLabel: settings.rejectLabel || 'Отклонить необязательные',
    reopenLabel: settings.reopenLabel || 'Настройки cookie',
  }

  const bannerLinks = (settings.bannerLinks || []).filter(
    (link): link is BannerLink & { label: string; url: string } =>
      Boolean(link.label?.trim() && link.url?.trim() && isSafeLink(link.url.trim())),
  )

  const showAcceptAll = settings.showAcceptAllButton !== false
  const showConfigure = settings.showConfigureButton !== false
  const showSave = settings.showSaveButton !== false
  const showReject = settings.showRejectButton !== false
  const showReopen = settings.showReopenButton !== false
  const showBannerClose = settings.showBannerCloseButton !== false
  const showSettingsClose = settings.showSettingsCloseButton !== false

  const bannerStyle = {
    '--cookie-banner-title-size': `${settings.bannerTitleSize || 16}px`,
    '--cookie-banner-text-size': `${settings.bannerTextSize || 14}px`,
    '--cookie-banner-link-size': `${settings.bannerLinkSize || 14}px`,
    '--cookie-banner-width': `${settings.bannerWidth || 760}px`,
    '--cookie-banner-card-width': `${settings.bannerCardWidth || 400}px`,
    '--cookie-banner-padding': `${settings.bannerPadding ?? 20}px`,
    '--cookie-banner-radius': `${settings.bannerRadius ?? 12}px`,
    '--cookie-banner-gap': `${settings.bannerGap ?? 24}px`,
    '--cookie-button-text-size': `${settings.buttonTextSize || 14}px`,
  } as React.CSSProperties

  const dialogStyle = {
    '--cookie-dialog-width': `${settings.dialogWidth || 520}px`,
    '--cookie-dialog-max-height': `${settings.dialogMaxHeight || 720}px`,
    '--cookie-dialog-padding': `${settings.dialogPadding || 24}px`,
    '--cookie-dialog-radius': `${settings.dialogRadius ?? 12}px`,
    '--cookie-settings-title-size': `${settings.settingsTitleSize || 22}px`,
    '--cookie-settings-description-size': `${settings.settingsDescriptionSize || 14}px`,
    '--cookie-category-title-size': `${settings.categoryTitleSize || 15}px`,
    '--cookie-category-description-size': `${settings.categoryDescriptionSize || 13}px`,
    '--cookie-button-text-size': `${settings.buttonTextSize || 14}px`,
  } as React.CSSProperties

  return (
    <>
      {consentState.ready && !consent && !settingsOpen && !bannerDismissed && (
        <section
          className={`cookie-consent ${settings.bannerPosition === 'top' ? 'cookie-consent--top' : 'cookie-consent--bottom'} cookie-consent--${settings.bannerAlignment || 'center'} cookie-consent--${settings.bannerLayout === 'horizontal' ? 'horizontal' : 'vertical'}`}
          aria-label="Настройки файлов cookie"
          style={bannerStyle}
        >
          {showBannerClose && (
            <button
              type="button"
              className="cookie-consent__close"
              aria-label="Закрыть окно cookie"
              onClick={() => setBannerDismissed(true)}
            >
              ×
            </button>
          )}

          <div className="cookie-consent__copy">
            <strong>{text.bannerTitle}</strong>
            <p>
              {text.bannerDescription}
              {bannerLinks.map((link, index) => (
                <React.Fragment key={`${link.url}-${index}`}>
                  {' '}
                  <a
                    href={link.url.trim()}
                    {...(/^https:\/\//i.test(link.url.trim())
                      ? { target: '_blank', rel: 'noopener noreferrer' }
                      : {})}
                  >
                    {link.label.trim()}
                  </a>
                  {index < bannerLinks.length - 1 ? ',' : '.'}
                </React.Fragment>
              ))}
            </p>
          </div>

          {(showAcceptAll || showConfigure) && (
            <div className="cookie-consent__actions">
              {showAcceptAll && (
                <button
                  type="button"
                  className="cookie-consent__button cookie-consent__button--primary"
                  onClick={() => save(true, true)}
                >
                  {text.acceptAllLabel}
                </button>
              )}
              {showConfigure && (
                <button
                  type="button"
                  className="cookie-consent__button"
                  onClick={openSettings}
                >
                  {text.configureLabel}
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {consentState.ready && (consent || bannerDismissed) && !settingsOpen && showReopen && (
        <button
          type="button"
          className="cookie-settings-reopen"
          style={{ fontSize: `${settings.reopenTextSize || 13}px` }}
          onClick={openSettings}
        >
          {text.reopenLabel}
        </button>
      )}

      {settingsOpen && (
        <div
          className="cookie-consent__backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSettingsOpen(false)
          }}
        >
          <section
            className="cookie-consent__dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cookie-consent-title"
            style={dialogStyle}
          >
            {showSettingsClose && (
              <button
                type="button"
                className="cookie-consent__dialog-close"
                aria-label="Закрыть настройки cookie"
                onClick={() => setSettingsOpen(false)}
              >
                ×
              </button>
            )}

            <h2 id="cookie-consent-title">{text.settingsTitle}</h2>
            <p className="cookie-consent__settings-description">{text.settingsDescription}</p>

            <div className="cookie-consent__option">
              <div>
                <strong>{text.necessaryLabel}</strong>
                <small>{text.necessaryDescription}</small>
              </div>
              <input type="checkbox" checked readOnly aria-label="Обязательные cookie включены" />
            </div>

            {analyticsEnabled && (
              <label className="cookie-consent__option">
                <span>
                  <strong>{text.analyticsLabel}</strong>
                  <small>{text.analyticsDescription}</small>
                </span>
                <input
                  type="checkbox"
                  checked={analytics}
                  onChange={(event) => setAnalytics(event.target.checked)}
                />
              </label>
            )}

            {marketingEnabled && (
              <label className="cookie-consent__option">
                <span>
                  <strong>{text.marketingLabel}</strong>
                  <small>{text.marketingDescription}</small>
                </span>
                <input
                  type="checkbox"
                  checked={marketing}
                  onChange={(event) => setMarketing(event.target.checked)}
                />
              </label>
            )}

            {(showSave || showReject) && (
              <div className="cookie-consent__actions cookie-consent__dialog-actions">
                {showSave && (
                  <button
                    type="button"
                    className="cookie-consent__button cookie-consent__button--primary"
                    onClick={() => save(analytics, marketing)}
                  >
                    {text.saveLabel}
                  </button>
                )}
                {showReject && (
                  <button
                    type="button"
                    className="cookie-consent__button"
                    onClick={() => save(false, false)}
                  >
                    {text.rejectLabel}
                  </button>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </>
  )
}
