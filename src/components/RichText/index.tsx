import { Fragment } from 'react'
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
import MediaLightbox from '@/components/MediaLightbox'
import { getMediaUrl } from '@/utilities/getMediaUrl'
import TooltipText from './TooltipText'
import { cn } from '@/utilities/ui'

type NodeTypes = DefaultNodeTypes | SerializedBlockNode<any> | SerializedTooltipTextNode

const internalDocToHref = ({ linkNode }: { linkNode: SerializedLinkNode }) => {
  const { value } = linkNode.fields.doc!
  if (typeof value !== 'object') {
    throw new Error('Expected value to be an object')
  }
  const slug = value.slug
  return `/${slug}`
}

const createJSXConverters = (enableMediaModal: boolean): JSXConvertersFunction<NodeTypes> =>
  ({ defaultConverters }) => ({
  ...defaultConverters,
  ...LinkJSXConverter({ internalDocToHref }),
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
    infoCallout: ({ node }: { node: any }) => {
      const style = (['info', 'warning', 'error', 'success'] as const).find(
        (value) => value === node.fields.style,
      ) ?? 'info'
      const content = typeof node.fields.content === 'string' ? node.fields.content : ''
      const icons = {
        info: 'ℹ',
        warning: '⚠',
        error: '✕',
        success: '✓',
      }
      const title = typeof node.fields.title === 'string' ? node.fields.title.trim() : ''

      return (
        <aside className={`payload-callout payload-callout--${style}`} role="note">
          <span className="payload-callout__icon" aria-hidden="true">{icons[style]}</span>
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
                converters={createJSXConverters(enableMediaModal)}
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
} & React.HTMLAttributes<HTMLDivElement>

export default function RichText(props: Props) {
  const {
    className,
    enableProse = true,
    enableGutter = true,
    enableMediaModal = false,
    ...rest
  } = props
  return (
    <ConvertRichText
      converters={createJSXConverters(enableMediaModal)}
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
