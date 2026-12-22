// @vitest-environment node

import sharp from 'sharp'
import { describe, expect, it, vi } from 'vitest'
import { getUploadTransformerInternal } from 'payload/internal'

import { createMediaWatermarkTransformer } from '../../../src/utilities/media-storage/media-watermark-transformer'
import { sharpTransformer } from '@payloadcms/transformer-sharp'

async function makeSourceFile() {
  const buffer = await sharp({
    create: {
      width: 2400,
      height: 1600,
      channels: 3,
      background: { r: 120, g: 120, b: 120 },
    },
  }).png().toBuffer()

  return new File([Uint8Array.from(buffer)], 'pipeline-source.png', { type: 'image/png' })
}

describe('Payload Sharp bridge + watermark upload pipeline', () => {
  it('watermarks the main file and every Sharp-generated variant without changing the source', async () => {
    const sharpStage = sharpTransformer({
      collections: {
        media: {
          variants: [
            { name: 'thumbnail', width: 300 },
            { name: 'square', width: 500, height: 500 },
            { name: 'small', width: 600 },
            { name: 'medium', width: 900 },
            { name: 'large', width: 1400 },
            { name: 'xlarge', width: 1920 },
            { name: 'og', width: 1200, height: 630, crop: 'center' },
          ],
          focalPoint: true,
        },
      },
    })
    const watermarkStage = createMediaWatermarkTransformer({
      resolveWatermark: vi.fn().mockResolvedValue({
        type: 'text',
        text: 'iziLive',
        position: 'bottom-right',
        opacity: 0.8,
        fontSize: 24,
      }),
    })
    const pipeline = [sharpStage, watermarkStage]
    const bridge = getUploadTransformerInternal(sharpStage)
    if (!bridge?.transformUpload) throw new Error('Expected Sharp upload bridge')

    const source = await makeSourceFile()
    const originalBytes = Buffer.from(await source.arrayBuffer())
    const doc = { watermarkMode: 'apply', _transforms: null } as never
    const req = {
      payload: {
        config: {
          upload: { transformers: pipeline },
        },
        collections: {
          media: { config: { upload: { focalPoint: true } } },
        },
      },
    } as never

    const results = await bridge.transformUpload({
      collectionSlug: 'media',
      file: source,
      req,
      transform: async (task) => {
        let currentFile = task.file ?? source

        for (const stage of pipeline) {
          if (!stage.transformFile) continue

          const eligibility = await stage.canTransform?.({
            collectionSlug: 'media',
            doc,
            originalDoc: doc,
            mimeType: currentFile.type,
            operation: 'upload',
            req,
          } as never)

          if (eligibility === false) continue

          const transformed = await stage.transformFile({
            collectionSlug: 'media',
            doc,
            file: currentFile,
            options: stage === sharpStage ? task.options : undefined,
            originalDoc: doc,
            originalSource: source,
            req,
            source: currentFile,
          } as never)

          if (transformed.status === 'continue' && transformed.file) {
            currentFile = transformed.file
          }
        }

        return currentFile
      },
    })

    expect(results).toHaveLength(8)
    expect(results.map((result) => result.fieldPath)).toEqual([
      'filename',
      'variants.thumbnail',
      'variants.square',
      'variants.small',
      'variants.medium',
      'variants.large',
      'variants.xlarge',
      'variants.og',
    ])

    for (const result of results) {
      expect(result.file, `Expected output for ${result.fieldPath}`).toBeInstanceOf(File)
      const output = result.file!
      const outputBytes = Buffer.from(await output.arrayBuffer())
      expect([...outputBytes], `${result.fieldPath} should contain a watermark`).not.toEqual([...originalBytes])
      const metadata = await sharp(outputBytes).metadata()
      expect(metadata.width).toBeGreaterThan(0)
      expect(metadata.height).toBeGreaterThan(0)
    }

    expect([...new Uint8Array(await source.arrayBuffer())]).toEqual([...originalBytes])
  })
})
