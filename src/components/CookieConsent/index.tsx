'use client'

import React, { useCallback, useEffect, useState } from 'react'

type Consent = {
  necessary: true
  analytics: boolean
  marketing: boolean
  updatedAt: string
}

const STORAGE_KEY = 'izilive-cookie-consent-v1'
const OPEN_SETTINGS_EVENT = 'izilive:open-cookie-settings'

function readConsent(): Consent | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    if (!value) return null
    const parsed = JSON.parse(value) as Partial<Consent>
    if (typeof parsed.analytics !== 'boolean' || typeof parsed.marketing !== 'boolean') return null
    return { necessary: true, analytics: parsed.analytics, marketing: parsed.marketing, updatedAt: parsed.updatedAt || '' }
  } catch {
    return null
  }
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

export function CookieConsent() {
  const [consentState, setConsentState] = useState<{ consent: Consent | null; ready: boolean }>({
    consent: null,
    ready: false,
  })
  const consent = consentState.consent
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [analytics, setAnalytics] = useState(true)
  const [marketing, setMarketing] = useState(true)
  const [bannerDismissed, setBannerDismissed] = useState(false)

  useEffect(() => {
    const saved = readConsent()
    if (saved?.analytics) loadAnalytics(saved.marketing)
    setConsentState({ consent: saved, ready: true })
    const openSettings = () => {
      const current = readConsent()
      setAnalytics(current?.analytics ?? true)
      setMarketing(current?.marketing ?? true)
      setSettingsOpen(true)
    }
    window.addEventListener(OPEN_SETTINGS_EVENT, openSettings)
    return () => window.removeEventListener(OPEN_SETTINGS_EVENT, openSettings)
  }, [])

  const save = useCallback((nextAnalytics: boolean, nextMarketing: boolean) => {
    const previousAnalytics = consent?.analytics ?? false
    const next: Consent = {
      necessary: true,
      analytics: nextAnalytics,
      marketing: nextMarketing,
      updatedAt: new Date().toISOString(),
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    setConsentState({ consent: next, ready: true })
    setSettingsOpen(false)

    const metrikaID = process.env.NEXT_PUBLIC_YANDEX_METRIKA_ID
    const gaID = process.env.NEXT_PUBLIC_GA_ID
    const gtag = (window as Window & { gtag?: (...args: unknown[]) => void }).gtag

    if (nextAnalytics && !previousAnalytics) {
      loadAnalytics(nextMarketing)
      return
    }

    if (previousAnalytics && !nextAnalytics) {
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
      // A full reload ends already-running tracker code. The saved choice prevents it
      // from being initialized again on the next page load.
      window.location.reload()
      return
    }

    if (nextAnalytics && gtag && gaID) {
      const granted = nextMarketing ? 'granted' : 'denied'
      gtag('consent', 'update', {
        analytics_storage: 'granted',
        ad_storage: granted,
        ad_user_data: granted,
        ad_personalization: granted,
      })
    }
  }, [consent?.analytics])

  const openSettings = () => {
    setAnalytics(consent?.analytics ?? true)
    setMarketing(consent?.marketing ?? true)
    setSettingsOpen(true)
  }

  return (
    <>
      {consentState.ready && !consent && !settingsOpen && !bannerDismissed && (
        <section className="cookie-consent" aria-label="Настройки файлов cookie">
          <button type="button" className="cookie-consent__close" aria-label="Закрыть окно cookie" onClick={() => setBannerDismissed(true)}>×</button>
          <div className="cookie-consent__copy">
            <strong>Мы используем файлы cookie</strong>
            <p>Обязательные cookie необходимы для корректной работы сайта и используются всегда. Аналитика и персонализация рекламы включаются только с вашего согласия. Если вы откажетесь от рекламных cookie, обычная неперсонализированная реклама всё равно может показываться. Изменить выбор можно в любой момент в настройках cookies.</p>
          </div>
          <div className="cookie-consent__actions">
            <button type="button" className="cookie-consent__button cookie-consent__button--primary" onClick={() => save(true, true)}>Принять все</button>
            <button type="button" className="cookie-consent__button" onClick={openSettings}>Настроить</button>
          </div>
        </section>
      )}

      {settingsOpen && (
        <div className="cookie-consent__backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSettingsOpen(false)
        }}>
          <section className="cookie-consent__dialog" role="dialog" aria-modal="true" aria-labelledby="cookie-consent-title">
            <h2 id="cookie-consent-title">Настройки файлов cookie</h2>
            <p>Вы можете выбрать, какие категории cookie разрешить. Обязательные cookie необходимы для работы сайта и не отключаются.</p>
            <div className="cookie-consent__option">
              <div><strong>Обязательные</strong><small>Работа сайта и безопасность</small></div>
              <input type="checkbox" checked readOnly aria-label="Обязательные cookie включены" />
            </div>
            <label className="cookie-consent__option">
              <span><strong>Аналитика</strong><small>Яндекс Метрика и Google Analytics, если подключены</small></span>
              <input type="checkbox" checked={analytics} onChange={(event) => setAnalytics(event.target.checked)} />
            </label>
            <label className="cookie-consent__option">
              <span><strong>Реклама</strong><small>Персонализация и отслеживание рекламы. При отказе обычная неперсонализированная реклама может показываться</small></span>
              <input type="checkbox" checked={marketing} onChange={(event) => setMarketing(event.target.checked)} />
            </label>
            <div className="cookie-consent__actions">
              <button type="button" className="cookie-consent__button cookie-consent__button--primary" onClick={() => save(analytics, marketing)}>Сохранить выбор</button>
              <button type="button" className="cookie-consent__button" onClick={() => save(false, false)}>Отклонить необязательные</button>
            </div>
          </section>
        </div>
      )}
    </>
  )
}

export function CookieSettingsLink() {
  return (
    <button
      type="button"
      className="cookie-settings-link"
      onClick={() => window.dispatchEvent(new Event(OPEN_SETTINGS_EVENT))}
    >
      Настройки cookies
    </button>
  )
}
