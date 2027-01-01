type MaintenanceSettings = {
  title?: string | null
  description?: string | null
  backgroundImage?: string | { url?: string | null } | null
  backgroundPosition?: string | null
  overlayOpacity?: number | null
  endAt?: string | null
  endAt_tz?: string | null
  showCountdown?: boolean | null
  eyebrowText?: string | null
  countdownHeading?: string | null
  daysLabel?: string | null
  hoursLabel?: string | null
  minutesLabel?: string | null
  secondsLabel?: string | null
  completionPrefix?: string | null
  indefiniteMessage?: string | null
  footerText?: string | null
}

function escapeHTML(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }
    return entities[character] ?? character
  })
}

export function createMaintenanceResponse(
  settings: MaintenanceSettings,
  requestURL: string,
): Response {
  const title =
    typeof settings.title === 'string' && settings.title.trim()
      ? settings.title.trim()
      : 'На сайте проводятся технические работы'

  const description =
    typeof settings.description === 'string'
      ? settings.description.trim()
      : 'Мы скоро вернёмся. Пожалуйста, загляните немного позже.'

  const allowedPositions = [
    'center',
    'center top',
    'center bottom',
    'left center',
    'right center',
  ]

  const backgroundPosition =
    typeof settings.backgroundPosition === 'string' &&
    allowedPositions.includes(settings.backgroundPosition)
      ? settings.backgroundPosition
      : 'center'

  const opacity =
    typeof settings.overlayOpacity === 'number' &&
    Number.isFinite(settings.overlayOpacity)
      ? Math.min(90, Math.max(0, settings.overlayOpacity)) / 100
      : 0.58

  const image =
    settings.backgroundImage &&
    typeof settings.backgroundImage === 'object'
      ? settings.backgroundImage.url
      : null

  let backgroundImageURL: string | null = null

  if (typeof image === 'string' && image.trim()) {
    try {
      const parsed = new URL(image, requestURL)
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        backgroundImageURL = parsed.toString()
      }
    } catch {
      backgroundImageURL = null
    }
  }

  const timeZone =
    typeof settings.endAt_tz === 'string' ? settings.endAt_tz : 'Europe/Berlin'

  let validTimeZone = 'Europe/Berlin'
  try {
    new Intl.DateTimeFormat('ru-RU', { timeZone }).format(new Date())
    validTimeZone = timeZone
  } catch {
    // Use the default timezone when a stored value is invalid.
  }

  const endAt =
    typeof settings.endAt === 'string' &&
    Number.isFinite(Date.parse(settings.endAt))
      ? new Date(settings.endAt).toISOString()
      : null

  const completionText = endAt
    ? new Intl.DateTimeFormat('ru-RU', {
        dateStyle: 'long',
        timeStyle: 'short',
        timeZone: validTimeZone,
      }).format(new Date(endAt))
    : null

  const showCountdown = settings.showCountdown !== false && Boolean(endAt)
  const getText = (value: string | null | undefined, fallback: string) =>
    typeof value === 'string' ? value.trim() : fallback

  const eyebrowText = getText(settings.eyebrowText, 'Технический перерыв')
  const countdownHeading = getText(
    settings.countdownHeading,
    'До завершения работ осталось',
  )
  const daysLabel = getText(settings.daysLabel, 'дней')
  const hoursLabel = getText(settings.hoursLabel, 'часов')
  const minutesLabel = getText(settings.minutesLabel, 'минут')
  const secondsLabel = getText(settings.secondsLabel, 'секунд')
  const completionPrefix = getText(
    settings.completionPrefix,
    'Планируемое завершение:',
  )
  const indefiniteMessage = getText(
    settings.indefiniteMessage,
    'Работы могут занять некоторое время. Спасибо за понимание.',
  )
  const footerText = getText(
    settings.footerText,
    'Спасибо за терпение и понимание',
  )

  const safeTitle = escapeHTML(title)
  const safeDescription = escapeHTML(description)
  const safeEyebrowText = escapeHTML(eyebrowText)
  const safeCountdownHeading = escapeHTML(countdownHeading)
  const safeDaysLabel = escapeHTML(daysLabel)
  const safeHoursLabel = escapeHTML(hoursLabel)
  const safeMinutesLabel = escapeHTML(minutesLabel)
  const safeSecondsLabel = escapeHTML(secondsLabel)
  const safeCompletionPrefix = escapeHTML(completionPrefix)
  const safeIndefiniteMessage = escapeHTML(indefiniteMessage)
  const safeFooterText = escapeHTML(footerText)
  const safeCompletionText = completionText
    ? escapeHTML(completionText)
    : null

  const imageMarkup = backgroundImageURL
    ? `<img class="background-image" src="${escapeHTML(backgroundImageURL)}" alt="" aria-hidden="true">`
    : ''

  const countdownMarkup = showCountdown
    ? `<section class="countdown" aria-label="${safeCountdownHeading || safeTitle}">
        ${safeCountdownHeading ? `<p class="countdown-heading">${safeCountdownHeading}</p>` : ''}
        <div class="countdown-grid" role="timer" aria-live="polite">
          <div class="time-unit"><strong id="days">00</strong>${daysLabel ? `<span>${safeDaysLabel}</span>` : ''}</div>
          <div class="time-unit"><strong id="hours">00</strong>${hoursLabel ? `<span>${safeHoursLabel}</span>` : ''}</div>
          <div class="time-unit"><strong id="minutes">00</strong>${minutesLabel ? `<span>${safeMinutesLabel}</span>` : ''}</div>
          <div class="time-unit"><strong id="seconds">00</strong>${secondsLabel ? `<span>${safeSecondsLabel}</span>` : ''}</div>
        </div>
        ${safeCompletionText ? `<p class="completion">${completionPrefix ? `${safeCompletionPrefix} ` : ''}${safeCompletionText}</p>` : ''}
      </section>`
    : (indefiniteMessage ? `<p class="indefinite">${safeIndefiniteMessage}</p>` : '')

  const html = `<!doctype html>
<html lang="ru" data-end-at="${endAt ?? ''}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex,nofollow,noarchive">
  <meta name="theme-color" content="#101827">
  <title>${safeTitle}</title>
  <style>
    *{box-sizing:border-box}
    html,body{margin:0;min-height:100%;font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
    body{min-height:100vh;min-height:100svh;background:#101827;color:#fff;display:grid;place-items:center;overflow-x:hidden}
    .background-image{position:fixed;inset:0;width:100%;height:100%;object-fit:cover;object-position:${backgroundPosition};z-index:0}
    .overlay{position:fixed;inset:0;background:linear-gradient(135deg,rgba(8,15,28,.88),rgba(12,26,43,.55)),rgba(7,14,28,${opacity});z-index:1}
    .ambient{position:fixed;width:520px;height:520px;border-radius:50%;background:rgba(75,139,220,.13);filter:blur(100px);top:-240px;right:-130px;z-index:2;pointer-events:none}
    main{position:relative;z-index:3;width:min(760px,calc(100% - 36px));padding:64px 24px;text-align:center}
    .mark{width:66px;height:66px;margin:0 auto 30px;border:1px solid rgba(255,255,255,.28);border-radius:22px;display:grid;place-items:center;background:rgba(255,255,255,.09);box-shadow:0 12px 40px rgba(0,0,0,.15)}
    .mark svg{width:31px;height:31px;stroke:#dbeafe}
    .eyebrow{font-size:12px;letter-spacing:.2em;text-transform:uppercase;color:#b9c9df;margin:0 0 18px;font-weight:650}
    h1{font-size:clamp(30px,5vw,48px);line-height:1.13;letter-spacing:-.035em;margin:0 auto 20px;max-width:680px;font-weight:750}
    .description{font-size:clamp(15px,2vw,18px);line-height:1.75;color:#d4deeb;max-width:590px;margin:0 auto}
    .countdown{margin:44px auto 0;padding:25px 22px 22px;max-width:570px;border:1px solid rgba(255,255,255,.17);border-radius:22px;background:rgba(9,18,32,.42);backdrop-filter:blur(16px);box-shadow:0 20px 70px rgba(0,0,0,.18)}
    .countdown-heading{margin:0 0 20px;color:#c5d3e4;font-size:13px}
    .countdown-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
    .time-unit{display:flex;flex-direction:column;gap:7px;min-width:0}
    .time-unit strong{font-variant-numeric:tabular-nums;font-size:clamp(27px,5vw,39px);font-weight:700;letter-spacing:-.04em}
    .time-unit span{font-size:11px;color:#aebfd3}
    .completion{font-size:12px;color:#aebfd3;margin:22px 0 0}
    .indefinite{margin:40px auto 0;color:#c5d3e4;font-size:14px}
    .footer{margin-top:42px;color:rgba(220,230,242,.62);font-size:12px}
    @media(max-width:440px){main{padding:42px 12px}.countdown{padding:22px 12px}.countdown-grid{gap:4px}.time-unit span{font-size:10px}}
    @media(prefers-reduced-motion:no-preference){.mark{animation:appear .7s ease both}main{animation:appear .8s ease both}@keyframes appear{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}}
  </style>
</head>
<body>
  ${imageMarkup}
  <div class="overlay"></div>
  <div class="ambient"></div>
  <main>
    <div class="mark" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 8v4l2.5 2.5"/>
        <circle cx="12" cy="12" r="9"/>
        <path d="M8 2.8 6.5 4.3M16 2.8l1.5 1.5"/>
      </svg>
    </div>
    ${safeEyebrowText ? `<p class="eyebrow">${safeEyebrowText}</p>` : ''}
    <h1>${safeTitle}</h1>
    ${safeDescription ? `<p class="description">${safeDescription}</p>` : ''}
    ${countdownMarkup}
    ${safeFooterText ? `<p class="footer">${safeFooterText}</p>` : ''}
  </main>
  <script>
    (() => {
      const endAt = Date.parse(document.documentElement.dataset.endAt || '');
      if (!Number.isFinite(endAt)) return;

      const fields = {
        days: document.getElementById('days'),
        hours: document.getElementById('hours'),
        minutes: document.getElementById('minutes'),
        seconds: document.getElementById('seconds')
      };

      if (!fields.days || !fields.hours || !fields.minutes || !fields.seconds) return;

      const pad = (value) => String(value).padStart(2, '0');

      const update = () => {
        const remaining = endAt - Date.now();

        if (remaining <= 0) {
          window.location.reload();
          return;
        }

        const totalSeconds = Math.floor(remaining / 1000);
        fields.days.textContent = pad(Math.floor(totalSeconds / 86400));
        fields.hours.textContent = pad(Math.floor((totalSeconds % 86400) / 3600));
        fields.minutes.textContent = pad(Math.floor((totalSeconds % 3600) / 60));
        fields.seconds.textContent = pad(totalSeconds % 60);
      };

      update();
      window.setInterval(update, 1000);
    })();
  </script>
</body>
</html>`

  const headers = new Headers({
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  })

  if (endAt) {
    const seconds = Math.max(1, Math.ceil((Date.parse(endAt) - Date.now()) / 1000))
    headers.set('Retry-After', String(seconds))
  }

  return new Response(html, {
    status: 503,
    headers,
  })
}
