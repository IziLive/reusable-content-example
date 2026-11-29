'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import PDFViewer from '@/components/PDFViewer'

type Props = {
  src: string
  filename: string
  kind: 'audio' | 'video' | 'pdf'
}

export default function MediaLightbox({ src, filename, kind }: Props) {
  const [open, setOpen] = useState(false)
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null)

  useEffect(() => {
    setPortalTarget(document.body)
  }, [])

  useEffect(() => {
    if (!open) return

    const previousOverflow = document.body.style.overflow
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const label = kind === 'audio' ? 'Аудио' : kind === 'video' ? 'Видео' : 'PDF'
  const triggerLabel =
    filename ||
    (kind === 'audio'
      ? 'Воспроизвести аудио'
      : kind === 'video'
        ? 'Открыть видео'
        : 'Открыть PDF')

  return (
    <>
      <button
        type="button"
        className="payload-media-lightbox__trigger"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
      >
        {triggerLabel}
      </button>

      {open && portalTarget &&
        createPortal(
          <div
            className="payload-media-lightbox"
            role="presentation"
            onClick={() => setOpen(false)}
          >
            <section
              className={`payload-media-lightbox__dialog${kind === 'pdf' ? ' payload-media-lightbox__dialog--pdf' : ''}`}
              role="dialog"
              aria-modal="true"
              aria-label={filename || label}
              onClick={(event) => event.stopPropagation()}
            >
              <header className="payload-media-lightbox__header">
                <strong className="payload-media-lightbox__title">
                  {filename || label}
                </strong>
                <button
                  type="button"
                  className="payload-media-lightbox__close"
                  onClick={() => setOpen(false)}
                  aria-label="Закрыть"
                >
                  ×
                </button>
              </header>

              {kind === 'audio' ? (
                <audio className="payload-media-lightbox__audio" src={src} controls autoPlay />
              ) : kind === 'video' ? (
                <video
                  className="payload-media-lightbox__video"
                  src={src}
                  controls
                  autoPlay
                  playsInline
                  preload="metadata"
                />
              ) : (
                <PDFViewer src={src} filename={filename} />
              )}
            </section>
          </div>,
          portalTarget,
        )}
    </>
  )
}
