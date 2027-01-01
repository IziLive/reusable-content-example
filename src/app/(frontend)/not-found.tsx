import Link from 'next/link'
import RichText from '@/components/RichText'
import { getCachedGlobal } from '@/utilities/getGlobals'
import { Button } from '@/components/ui/button'

type RichTextData = Parameters<typeof RichText>[0]['data']

type NotFoundPageData = {
  errorCode?: string | null
  title?: string | null
  description?: string | null
  backgroundImage?: {
    url?: string | null
    alt?: string | null
  } | string | number | null
  backgroundPosition?: string | null
  overlayOpacity?: number | null
  sectionHeight?: string | null
  buttonLabel?: string | null
  buttonLink?: string | null
  content?: RichTextData | null
}

export default async function NotFound() {
  const page = (await getCachedGlobal('not-found-page', 1)()) as NotFoundPageData

  const backgroundImage =
    page.backgroundImage &&
    typeof page.backgroundImage === 'object' &&
    'url' in page.backgroundImage
      ? page.backgroundImage
      : null

  const backgroundUrl = backgroundImage?.url || undefined
  const hasBackgroundImage = Boolean(backgroundUrl)
  const overlayOpacity = Math.min(90, Math.max(0, page.overlayOpacity ?? 45))

  return (
    <main>
      <section
        className={`relative isolate flex w-full items-center justify-center overflow-hidden px-5 py-20 text-center ${
          hasBackgroundImage
            ? 'text-white'
            : 'bg-background text-foreground'
        }`}
        style={{
          minHeight: page.sectionHeight || '70vh',
          backgroundImage: backgroundUrl ? `url("${backgroundUrl}")` : undefined,
          backgroundSize: 'cover',
          backgroundPosition: page.backgroundPosition || 'center',
          backgroundRepeat: 'no-repeat',
        }}
      >
        {hasBackgroundImage && (
          <div
            aria-hidden="true"
            className="absolute inset-0 z-0 bg-black"
            style={{
              opacity: overlayOpacity / 100,
            }}
          />
        )}

        <div className="relative z-10 mx-auto w-full max-w-3xl">
          <div className="mb-5 text-6xl font-bold tracking-tight sm:text-8xl">
            {page.errorCode || '404'}
          </div>

          <h1 className="mb-5 text-3xl font-bold sm:text-5xl">
            {page.title || 'Страница не найдена'}
          </h1>

          {page.description && (
            <p className="mx-auto mb-8 max-w-2xl text-base leading-relaxed sm:text-lg">
              {page.description}
            </p>
          )}

          {page.content && (
            <div
              className={`prose mx-auto mb-8 max-w-2xl text-left ${
                hasBackgroundImage ? 'prose-invert' : ''
              }`}
            >
              <RichText data={page.content} />
            </div>
          )}

          <Button
            asChild
            variant="default"
            size="lg"
            className={
              hasBackgroundImage
                ? 'border-white bg-white text-neutral-900 hover:bg-neutral-100 hover:text-neutral-900'
                : undefined
            }
          >
            <Link href={page.buttonLink || '/'}>
              {page.buttonLabel || 'Вернуться на главную'}
            </Link>
          </Button>
        </div>
      </section>
    </main>
  )
}
