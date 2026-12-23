import {
  createClientCollectionConfig,
  type Payload,
} from 'payload'
import { Upload } from '@payloadcms/ui'

type WatermarkAssetsUploadProps = {
  i18n: Parameters<typeof createClientCollectionConfig>[0]['i18n']
  payload: Payload
}

export default function WatermarkAssetsUpload({
  i18n,
  payload,
}: WatermarkAssetsUploadProps) {
  const collection = payload.collections['watermark-assets']?.config
  if (!collection) return null

  const clientCollection = createClientCollectionConfig({
    collection,
    defaultIDType: payload.config.db.defaultIDType,
    i18n,
    importMap: payload.importMap,
  })

  return (
    <Upload
      collectionSlug="watermark-assets"
      uploadConfig={clientCollection.upload}
    />
  )
}
