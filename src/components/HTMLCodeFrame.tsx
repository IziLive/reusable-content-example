'use client'

import { useEffect, useRef, useState } from 'react'

const THEME_VARIABLES = [
  '--background',
  '--foreground',
  '--card',
  '--card-foreground',
  '--popover',
  '--popover-foreground',
  '--primary',
  '--primary-foreground',
  '--secondary',
  '--secondary-foreground',
  '--muted',
  '--muted-foreground',
  '--accent',
  '--accent-foreground',
  '--destructive',
  '--destructive-foreground',
  '--border',
  '--input',
  '--ring',
  '--radius',
  '--success',
  '--warning',
  '--error',
]

const FRAME_SCRIPT =
  "(() => {\\n  const sendHeight = () => {\\n    const height = Math.ceil(Math.max(\\n      document.documentElement.scrollHeight,\\n      document.body ? document.body.scrollHeight : 0,\\n      document.documentElement.getBoundingClientRect().height,\\n      document.body ? document.body.getBoundingClientRect().height : 0\\n    ));\\n    parent.postMessage({ type: 'payload-html-height', height }, '*');\\n  };\\n  const observer = new ResizeObserver(sendHeight);\\n  observer.observe(document.documentElement);\\n  if (document.body) observer.observe(document.body);\\n  window.addEventListener('load', sendHeight);\\n  window.addEventListener('resize', sendHeight);\\n  window.addEventListener('message', (event) => {\\n    if (event.source !== parent || !event.data || event.data.type !== 'payload-html-theme') return;\\n    const theme = event.data.theme;\\n    if (!theme || typeof theme !== 'object') return;\\n    for (const [name, value] of Object.entries(theme.variables || {})) {\\n      if (/^--[a-z0-9-]+$/i.test(name) && typeof value === 'string' && value.length < 200) {\\n        document.documentElement.style.setProperty(name, value);\\n      }\\n    }\\n    if (typeof theme.fontFamily === 'string' && theme.fontFamily.length < 300) {\\n      document.documentElement.style.setProperty('--payload-html-font-family', theme.fontFamily);\\n    }\\n    sendHeight();\\n  });\\n  parent.postMessage({ type: 'payload-html-ready' }, '*');\\n  sendHeight();\\n})();"

type Props = { html: string }

export default function HTMLCodeFrame({ html }: Props) {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [height, setHeight] = useState(1)

  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe) return

    const sendTheme = () => {
      const rootStyles = window.getComputedStyle(document.documentElement)
      const variables: Record<string, string> = {}
      for (const name of THEME_VARIABLES) {
        const value = rootStyles.getPropertyValue(name).trim()
        if (value) variables[name] = value
      }
      const fontFamily = window.getComputedStyle(document.body).fontFamily
      iframe.contentWindow?.postMessage(
        { type: 'payload-html-theme', theme: { variables, fontFamily } },
        '*',
      )
    }

    const handleMessage = (event: MessageEvent) => {
      if (event.source !== iframe.contentWindow || !event.data) return
      if (event.data.type === 'payload-html-ready') {
        sendTheme()
      } else if (event.data.type === 'payload-html-height') {
        const nextHeight = Number(event.data.height)
        if (Number.isFinite(nextHeight)) {
          setHeight(Math.min(10000, Math.max(1, Math.ceil(nextHeight))))
        }
      }
    }

    window.addEventListener('message', handleMessage)
    const observer = new MutationObserver(sendTheme)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'style', 'data-theme'],
      childList: true,
      subtree: true,
    })
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['class', 'style', 'data-theme'],
    })
    sendTheme()

    return () => {
      window.removeEventListener('message', handleMessage)
      observer.disconnect()
    }
  }, [])

  const srcDoc = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-/+ZPQntamgXFUSecjFaOdociglqOLD8nOcIPoLGiouc='; connect-src 'none'; form-action 'none'; object-src 'none'; base-uri 'none'; img-src data: https: http:; style-src 'unsafe-inline' https: http:; font-src data: https: http:;">
<style>
:root { font-family: var(--payload-html-font-family, sans-serif); color: hsl(var(--foreground, 0 0% 5%)); }
*, *::before, *::after { box-sizing: border-box; }
html, body { width: 100%; max-width: 100%; margin: 0; padding: 0; }
body { color: hsl(var(--foreground, 0 0% 5%)); font-family: var(--payload-html-font-family, sans-serif); font-size: 1rem; line-height: 1.6; overflow-wrap: anywhere; }
img, video, canvas, svg, iframe { max-width: 100%; }
img, video { height: auto; }
table { max-width: 100%; border-collapse: collapse; display: block; overflow-x: auto; }
pre { max-width: 100%; overflow-x: auto; white-space: pre-wrap; overflow-wrap: anywhere; }
a { color: hsl(var(--primary, 0 0% 5%)); }
</style>
</head>
<body>
${html}
<script>${FRAME_SCRIPT}</script>
</body>
</html>`

  return (
    <iframe
      ref={iframeRef}
      title="HTML-вставка"
      srcDoc={srcDoc}
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      loading="lazy"
      scrolling="no"
      style={{
        display: 'block',
        width: '100%',
        height,
        border: 0,
        background: 'transparent',
        overflow: 'hidden',
      }}
    />
  )
}
