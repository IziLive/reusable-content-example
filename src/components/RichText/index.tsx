import { Fragment } from 'react'
import type { CSSProperties } from 'react'
import {
  AlertTriangle,
  Bell,
  BookOpen,
  CheckCircle2,
  Heart,
  HelpCircle,
  Info,
  Lightbulb,
  ShieldAlert,
  Star,
  XCircle,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { DefaultNodeTypes, SerializedLinkNode, SerializedBlockNode } from '@payloadcms/richtext-lexical'
import {
  JSXConvertersFunction,
  LinkJSXConverter,
  RichText as ConvertRichText,
} from '@payloadcms/richtext-lexical/react'
import type { SerializedRelationshipNode, SerializedUploadNode } from '@payloadcms/richtext-lexical'
import type { SerializedTooltipTextNode } from '@/features/Tooltip/nodes/TooltipTextNode'
import type { SerializedEditorState } from 'lexical'

import LightboxImage from '@/components/LightboxImage'
import HTMLCodeFrame from '@/components/HTMLCodeFrame'
import ContentButton from '@/components/RichText/ContentButton'
import './styles.css'
import MediaLightbox from '@/components/MediaLightbox'
import { getMediaUrl } from '@/utilities/getMediaUrl'
import TooltipText from './TooltipText'
import { cn } from '@/utilities/ui'
import { richTextStyleConfig } from '@/fields/richTextStyleConfig'
import EmbeddedVerticalNavigation from './EmbeddedVerticalNavigation'
import {
  noProtection,
  type ResolvedContentProtection,
} from '@/blocks/Content/protection'

type NodeTypes = DefaultNodeTypes | SerializedBlockNode<any> | SerializedTooltipTextNode

const calloutIcons: Record<string, LucideIcon> = {
  lightbulb: Lightbulb,
  info: Info,
  alert: AlertTriangle,
  check: CheckCircle2,
  x: XCircle,
  star: Star,
  bell: Bell,
  book: BookOpen,
  shield: ShieldAlert,
  zap: Zap,
  heart: Heart,
  help: HelpCircle,
}

const richTextStyles = richTextStyleConfig as unknown as Record<
  string,
  Record<string, { css: Record<string, string> }>
>

const hyphenToCamel = (property: string) =>
  property.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())

const legacyCalloutIcons: Record<string, string> = {
  info: 'info',
  warning: 'alert',
  error: 'x',
  success: 'check',
}

const safeHexColor = (value: unknown): string | undefined =>
  typeof value === 'string' && /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(value.trim())
    ? value.trim()
    : undefined

const internalDocToHref = ({ linkNode }: { linkNode: SerializedLinkNode }) => {
  const { value } = linkNode.fields.doc!
  if (typeof value !== 'object') {
    throw new Error('Expected value to be an object')
  }
  const slug = value.slug
  return `/${slug}`
}

const createJSXConverters = (enableMediaModal: boolean, pageProtection: ResolvedContentProtection = noProtection): JSXConvertersFunction<NodeTypes> =>
  ({ defaultConverters }) => ({
  ...defaultConverters,
  ...LinkJSXConverter({ internalDocToHref }),
  text: (args) => {
    const { node } = args
    let rendered =
      typeof defaultConverters.text === 'function'
        ? defaultConverters.text(args)
        : node.text

    const nodeState = (node as typeof node & { $?: Record<string, string> }).$
    if (nodeState) {
      const styles: CSSProperties = {}
      for (const [stateKey, stateValue] of Object.entries(nodeState)) {
        const css = richTextStyles[stateKey]?.[stateValue]?.css
        if (!css) continue
        for (const [property, value] of Object.entries(css)) {
          ;(styles as Record<string, string>)[hyphenToCamel(property)] = value
        }
      }
      if (Object.keys(styles).length > 0) {
        rendered = <span style={styles}>{rendered}</span>
      }
    }

    return rendered
  },
  paragraph: ({ node, nodesToJSX }) => {
    const isImageUpload = (child: (typeof node.children)[number]) => {
      if (child.type !== 'upload') {
        return false
      }

      const uploadNode = child as SerializedUploadNode
      return (
        uploadNode.value !== null &&
        typeof uploadNode.value === 'object' &&
        typeof uploadNode.value.mimeType === 'string' &&
        uploadNode.value.mimeType.startsWith('image/')
      )
    }

    const containsImage = node.children.some(isImageUpload)

    if (!containsImage) {
      const children = nodesToJSX({ nodes: node.children })
      return children.length ? <p>{children}</p> : <p><br /></p>
    }

    const sections: React.ReactNode[] = []
    let inlineNodes: typeof node.children = []

    const flushInlineNodes = () => {
      if (inlineNodes.length > 0) {
        sections.push(
          <p key={`text-${sections.length}`}>{nodesToJSX({ nodes: inlineNodes })}</p>,
        )
        inlineNodes = []
      }
    }

    node.children.forEach((child) => {
      if (isImageUpload(child)) {
        flushInlineNodes()
        sections.push(
          <Fragment key={`image-${sections.length}`}>
            {nodesToJSX({ nodes: [child] })}
          </Fragment>,
        )
      } else {
        inlineNodes.push(child)
      }
    })

    flushInlineNodes()
    return <div>{sections}</div>
  },
  tooltipText: ({ node }) => (
    <TooltipText text={node.text} tooltip={node.tooltip} />
  ),
  blocks: {
    verticalNavigation: ({ node }: { node: any }) => (
      <EmbeddedVerticalNavigation
        fields={node.fields ?? {}}
        pageProtection={pageProtection}
        renderRichText={(data, protection) => (
          <RichText
            data={data}
            enableGutter={false}
            enableMediaModal={enableMediaModal}
            pageProtection={protection}
          />
        )}
      />
    ),
    contentButton: ({ node }: { node: any }) => (
      <ContentButton fields={node.fields ?? {}} />
    ),
    htmlCode: ({ node }: { node: any }) => {
      const html = typeof node.fields?.html === 'string' ? node.fields.html : ''
      return html.trim() ? <HTMLCodeFrame html={html} /> : null
    },
    imageText: ({ node }: { node: any }) => {
      const fields = node.fields ?? {}
      const image =
        fields.image && typeof fields.image === 'object'
          ? (fields.image as Record<string, unknown>)
          : null
      const imageURL = typeof image?.url === 'string' ? image.url : ''
      const imageAlt =
        typeof image?.alt === 'string' ? image.alt : ''
      const imageWidth = ['33', '40', '50'].includes(String(fields.imageWidth))
        ? String(fields.imageWidth)
        : '40'
      const imageWidthClass =
        imageWidth === '33'
          ? 'md:w-1/3'
          : imageWidth === '50'
            ? 'md:w-1/2'
            : 'md:w-2/5'
      const imagePosition = fields.position === 'right' ? 'right' : 'left'
      const textData =
        fields.text && typeof fields.text === 'object' && 'root' in fields.text
          ? (fields.text as SerializedEditorState)
          : null

      return (
        <div
          className={cn(
            'my-6 flex flex-col gap-4 md:flex-row md:items-start',
            imagePosition === 'right' && 'md:flex-row-reverse',
          )}
        >
          {imageURL && (
            <div className={cn('w-full shrink-0 [&>figure]:my-0 [&_img]:!mt-[1.7em]', imageWidthClass)}>
              <LightboxImage
                src={getMediaUrl(imageURL, typeof image?.updatedAt === 'string' ? image.updatedAt : undefined)}
                alt={imageAlt}
                width={typeof image?.width === 'number' ? image.width : undefined}
                height={typeof image?.height === 'number' ? image.height : undefined}
              />
            </div>
          )}
          {textData && (
            <div className="min-w-0 flex-1 [&>*:first-child]:mt-0">
              <ConvertRichText
                data={textData}
                converters={createJSXConverters(enableMediaModal, pageProtection)}
              />
            </div>
          )}
        </div>
      )
    },
    infoCallout: ({ node }: { node: any }) => {
      const fields = node.fields ?? {}
      const legacyStyle = ['info', 'warning', 'error', 'success'].includes(fields.style)
        ? fields.style
        : 'info'
      const preset = ['blue', 'amber', 'green', 'rose', 'neutral', 'custom'].includes(fields.preset)
        ? fields.preset
        : ({ info: 'blue', warning: 'amber', error: 'rose', success: 'green' } as Record<string, string>)[legacyStyle]
      const iconName =
        typeof fields.icon === 'string'
          ? fields.icon
          : legacyCalloutIcons[legacyStyle]
      const Icon = iconName !== 'none' ? calloutIcons[iconName] : undefined
      const iconSize = [18, 24, 30, 36].includes(Number(fields.iconSize))
        ? Number(fields.iconSize)
        : 24
      const title = typeof fields.title === 'string' ? fields.title.trim() : ''
      const content = typeof fields.content === 'string' ? fields.content : ''
      const borderWidth = Number.isFinite(Number(fields.borderWidth))
        ? Math.min(8, Math.max(0, Number(fields.borderWidth)))
        : 1
      const radius = Number.isFinite(Number(fields.radius))
        ? Math.min(32, Math.max(0, Number(fields.radius)))
        : 8
      const accentWidth = Number.isFinite(Number(fields.accentWidth))
        ? Math.min(12, Math.max(2, Number(fields.accentWidth)))
        : 4
      const customProperties: CSSProperties = {
        '--callout-background': safeHexColor(fields.backgroundColor),
        '--callout-border': safeHexColor(fields.borderColor),
        '--callout-accent': safeHexColor(fields.accentColor),
        '--callout-icon-color': safeHexColor(fields.iconColor),
        '--callout-border-width': `${borderWidth}px`,
        '--callout-accent-width': `${accentWidth}px`,
        '--callout-radius': `${radius}px`,
        '--callout-icon-size': `${iconSize}px`,
      } as CSSProperties
      const borderStyle = ['solid', 'dashed', 'dotted'].includes(fields.borderStyle)
        ? fields.borderStyle
        : 'solid'
      const accentStyle = ['solid', 'gradient', 'striped'].includes(fields.accentStyle)
        ? fields.accentStyle
        : 'solid'

      return (
        <aside
          className={`payload-callout payload-callout--${preset} payload-callout--accent-${accentStyle}`}
          style={{ ...customProperties, borderStyle } as CSSProperties}
          role="note"
        >
          {Icon && (
            <span className="payload-callout__icon" aria-hidden="true">
              <Icon size={iconSize} strokeWidth={2} />
            </span>
          )}
          <div className="payload-callout__body">
            {title && <strong className="payload-callout__title">{title}</strong>}
            <div className="payload-callout__content">{content}</div>
          </div>
        </aside>
      )
    },
  },
  relationship: ({ node }) => {
    const relationshipNode = node as SerializedRelationshipNode
    const relatedDocument = relationshipNode.value

    // Relationship values are IDs when the document was not populated (depth: 0).
    if (!relatedDocument || typeof relatedDocument !== 'object') {
      return null
    }

    const document = relatedDocument as unknown as Record<string, unknown>
    const title =
      typeof document.title === 'string'
        ? document.title
        : typeof document.name === 'string'
          ? document.name
          : 'Связанный материал'
    const listing = document.listing as Record<string, unknown> | undefined
    const meta = document.meta as Record<string, unknown> | undefined
    const description =
      typeof listing?.excerpt === 'string'
        ? listing.excerpt
        : typeof document.description === 'string'
          ? document.description
          : typeof meta?.description === 'string'
            ? meta.description
            : ''
    const cardImage = listing?.cardImage as Record<string, unknown> | undefined
    const imageURL = typeof cardImage?.url === 'string' ? cardImage.url : ''
    const imageAlt = typeof cardImage?.alt === 'string' ? cardImage.alt : title
    const imageUpdatedAt =
      typeof cardImage?.updatedAt === 'string' ? cardImage.updatedAt : undefined
    const slug = typeof document.slug === 'string' ? document.slug : ''
    const href =
      relationshipNode.relationTo === 'pages' && slug
        ? `/${slug}`
        : relationshipNode.relationTo === 'categories' && slug
          ? `/category/${slug}`
          : null

    const cardContent = (
      <>
        {imageURL && (
          <img
            className="payload-relationship-card__image"
            src={getMediaUrl(imageURL, imageUpdatedAt)}
            alt={imageAlt}
            loading="lazy"
          />
        )}
        <div className="payload-relationship-card__content">
          <strong className="payload-relationship-card__title">{title}</strong>
          {description && (
            <p className="payload-relationship-card__description">{description}</p>
          )}
        </div>
      </>
    )

    return (
      <div className="payload-relationship-card-container">
        {href ? (
          <a className="payload-relationship-card" href={href}>
            {cardContent}
          </a>
        ) : (
          <div className="payload-relationship-card">
            {cardContent}
          </div>
        )}
      </div>
    )
  },
  upload: ({ node }) => {
    const uploadNode = node as SerializedUploadNode

    if (!uploadNode.value || typeof uploadNode.value !== 'object') {
      return null
    }

    const media = uploadNode.value
    const alt =
      typeof uploadNode.fields?.alt === 'string'
        ? uploadNode.fields.alt
        : typeof media.alt === 'string'
          ? media.alt
          : ''

    const filename = typeof media.filename === 'string' ? media.filename : ''
    const mimeType = typeof media.mimeType === 'string' ? media.mimeType : ''
    const isMp3 = mimeType === 'audio/mpeg' || filename.toLowerCase().endsWith('.mp3')
    const isMp4 = mimeType === 'video/mp4' || filename.toLowerCase().endsWith('.mp4')

    if (enableMediaModal && media.url && (isMp3 || isMp4)) {
      return (
        <MediaLightbox
          src={getMediaUrl(media.url, media.updatedAt)}
          filename={filename || (isMp3 ? 'Аудио MP3' : 'Видео MP4')}
          kind={isMp3 ? 'audio' : 'video'}
        />
      )
    }

    if (!media.mimeType?.startsWith('image/') || !media.url) {
      return media.url ? (
        <a href={media.url} rel="noopener noreferrer">
          {filename || 'Скачать файл'}
        </a>
      ) : null
    }

    const captionData = uploadNode.fields?.caption
    const caption =
      typeof captionData === 'string'
        ? captionData
        : captionData &&
            typeof captionData === 'object' &&
            'root' in captionData
          ? (
              <ConvertRichText
                data={captionData as SerializedEditorState}
                converters={createJSXConverters(enableMediaModal, pageProtection)}
              />
            )
          : null

    const imageWidth = media.width || undefined
    const imageHeight = media.height || undefined

    return (
      <LightboxImage
        src={media.url}
        alt={alt}
        width={imageWidth}
        height={imageHeight}
        align={uploadNode.format}
        caption={caption}
      />
    )
  },
})

type Props = {
  data: SerializedEditorState
  enableGutter?: boolean
  enableProse?: boolean
  enableMediaModal?: boolean
  pageProtection?: ResolvedContentProtection
} & React.HTMLAttributes<HTMLDivElement>

export default function RichText(props: Props) {
  const {
    className,
    enableProse = true,
    enableGutter = true,
    enableMediaModal = false,
    pageProtection = noProtection,
    ...rest
  } = props
  return (
    <ConvertRichText
      converters={createJSXConverters(enableMediaModal, pageProtection)}
      className={cn(
        'payload-richtext',
        {
          container: enableGutter,
          'max-w-none': !enableGutter,
          'mx-auto prose md:prose-md dark:prose-invert': enableProse,
        },
        className,
      )}
      {...rest}
    />
  )
}
