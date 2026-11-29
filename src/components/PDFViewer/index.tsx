'use client'

import { useEffect, useRef, useState } from 'react'
import type { PDFDocumentLoadingTask, PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist/types/src/display/api'

type Props = {
  src: string
  filename: string
}

function PDFPage({
  document,
  pageNumber,
  containerWidth,
  zoom,
}: {
  document: PDFDocumentProxy
  pageNumber: number
  containerWidth: number
  zoom: number
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [pageWidth, setPageWidth] = useState(0)

  useEffect(() => {
    let cancelled = false
    let renderTask: ReturnType<PDFPageProxy['render']> | undefined

    const renderPage = async () => {
      if (!containerWidth) return

      try {
        const page = await document.getPage(pageNumber)
        if (cancelled) return

        const baseViewport = page.getViewport({ scale: 1 })
        const fitScale = Math.min((containerWidth - 32) / baseViewport.width, 1.5)
        const viewport = page.getViewport({ scale: Math.max(fitScale, 0.1) * zoom })
        const canvas = canvasRef.current
        const context = canvas?.getContext('2d')

        if (!canvas || !context || cancelled) return

        const outputScale = Math.min(window.devicePixelRatio || 1, 2)
        canvas.width = Math.floor(viewport.width * outputScale)
        canvas.height = Math.floor(viewport.height * outputScale)
        setPageWidth(viewport.width)
        context.setTransform(outputScale, 0, 0, outputScale, 0, 0)

        renderTask = page.render({ canvas, canvasContext: context, viewport })
        await renderTask.promise
      } catch (error) {
        if (!cancelled && (error as Error).name !== 'RenderingCancelledException') {
          console.error('PDF page rendering failed', error)
        }
      }
    }

    void renderPage()

    return () => {
      cancelled = true
      renderTask?.cancel()
    }
  }, [containerWidth, document, pageNumber, zoom])

  return (
    <div className="payload-pdf-viewer__page" style={{ width: pageWidth ? `${pageWidth}px` : '100%' }}>
      <canvas ref={canvasRef} aria-label={`Страница ${pageNumber}`} />
      <span className="payload-pdf-viewer__page-number">{pageNumber}</span>
    </div>
  )
}

export default function PDFViewer({ src, filename }: Props) {
  const pagesRef = useRef<HTMLDivElement>(null)
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null)
  const [containerWidth, setContainerWidth] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [error, setError] = useState(false)

  useEffect(() => {
    const element = pagesRef.current
    if (!element) return

    const observer = new ResizeObserver(([entry]) => {
      setContainerWidth(entry.contentRect.width)
    })
    observer.observe(element)

    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    let cancelled = false
    let loadingTask: PDFDocumentLoadingTask | undefined

    const loadPDF = async () => {
      try {
        const pdfjs = await import('pdfjs-dist')
        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          'pdfjs-dist/build/pdf.worker.min.mjs',
          import.meta.url,
        ).toString()

        loadingTask = pdfjs.getDocument(src)
        const loadedDocument = await loadingTask.promise

        if (!cancelled) setDocument(loadedDocument)
        else await loadingTask.destroy()
      } catch (loadError) {
        if (!cancelled) {
          console.error('PDF loading failed', loadError)
          setError(true)
        }
      }
    }

    setDocument(null)
    setError(false)
    void loadPDF()

    return () => {
      cancelled = true
      if (loadingTask) void loadingTask.destroy()
    }
  }, [src])

  return (
    <div className="payload-pdf-viewer">
      <div className="payload-pdf-viewer__toolbar">
        <div className="payload-pdf-viewer__zoom">
          <button
            type="button"
            onClick={() => setZoom((value) => Math.max(0.5, Number((value - 0.25).toFixed(2))))}
            disabled={zoom <= 0.5}
            aria-label="Уменьшить масштаб"
          >
            −
          </button>
          <span>{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => setZoom((value) => Math.min(2.5, Number((value + 0.25).toFixed(2))))}
            disabled={zoom >= 2.5}
            aria-label="Увеличить масштаб"
          >
            +
          </button>
        </div>
        {document && <span>{document.numPages} стр.</span>}
        <a href={src} download={filename || 'document.pdf'}>
          Скачать
        </a>
      </div>

      <div className="payload-pdf-viewer__pages" ref={pagesRef}>
        {error ? (
          <p className="payload-pdf-viewer__message" role="alert">
            Не удалось открыть PDF. Проверьте доступность файла или скачайте его.
          </p>
        ) : !document ? (
          <p className="payload-pdf-viewer__message">Загрузка PDF…</p>
        ) : (
          Array.from({ length: document.numPages }, (_, index) => (
            <PDFPage
              key={index + 1}
              document={document}
              pageNumber={index + 1}
              containerWidth={containerWidth}
              zoom={zoom}
            />
          ))
        )}
      </div>
    </div>
  )
}
