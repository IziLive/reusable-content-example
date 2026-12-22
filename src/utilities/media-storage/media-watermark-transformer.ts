import type {
  CanTransformArgs,
  PayloadRequest,
  TransformFileArgs,
  TransformFileResult,
  UploadTransformer,
} from 'payload'

import { processMediaImageVariants, type MediaWatermarkConfig } from './image-processor'

const supportedMimeTypes = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
] as const

export type ResolveUploadWatermark = (args: {
  collectionSlug: string
  doc: Readonly<TransformFileArgs['doc']>
  req: PayloadRequest
}) => Promise<MediaWatermarkConfig | undefined>

export type CreateMediaWatermarkTransformerOptions = {
  resolveWatermark: ResolveUploadWatermark
  slug?: string
}

/**
 * Creates a public-contract Payload upload transformer.
 *
 * It runs after the image-size transformer, so each stored public representation
 * (main file and generated size) receives the watermark independently. Payload
 * retains the pre-transform upload as `original` when this stage changes the
 * main file. This transformer never writes to storage.
 */
export function createMediaWatermarkTransformer(
  options: CreateMediaWatermarkTransformerOptions,
): UploadTransformer {
  const transformer: UploadTransformer = {
    slug: options.slug ?? 'media-watermark',
    mimeTypes: [...supportedMimeTypes],

    canTransform: ({ collectionSlug, mimeType, doc }: CanTransformArgs) => {
      if (collectionSlug !== 'media') return false
      if (!supportedMimeTypes.includes(mimeType as (typeof supportedMimeTypes)[number])) {
        return false
      }
      return doc.watermarkMode !== 'disable'
    },

    transformFile: async ({
      collectionSlug,
      doc,
      file,
      req,
    }: TransformFileArgs): Promise<TransformFileResult> => {
      if (collectionSlug !== 'media') return { status: 'continue' }

      const watermark = await options.resolveWatermark({ collectionSlug, doc, req })
      if (!watermark) return { status: 'continue' }

      const input = Buffer.from(await file.arrayBuffer())
      const [processed] = await processMediaImageVariants(
        input,
        [{ name: 'watermarked', format: getOutputFormat(file.type) }],
        watermark,
      )

      if (!processed) {
        throw new Error('Watermark processing did not produce an output file')
      }

      return {
        file: new File([Uint8Array.from(processed.buffer)], file.name, { type: file.type }),
        status: 'continue',
      }
    },
  }

  return transformer
}

function getOutputFormat(mimeType: string): 'jpeg' | 'png' | 'webp' | 'avif' {
  switch (mimeType) {
    case 'image/jpeg': return 'jpeg'
    case 'image/png': return 'png'
    case 'image/webp': return 'webp'
    case 'image/avif': return 'avif'
    default: throw new Error(`Unsupported watermark input MIME type: ${mimeType}`)
  }
}
