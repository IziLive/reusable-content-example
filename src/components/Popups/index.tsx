import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { PopupDisplay } from './PopupDisplay'

export async function Popups() {
  try {
    const payload = await getPayload({ config: configPromise })
    const result = await payload.find({
      collection: 'popups',
      depth: 1,
      limit: 20,
      pagination: false,
      overrideAccess: false,
      where: {
        and: [
          { status: { equals: 'published' } },
          { enabled: { equals: true } },
        ],
      },
    })

    return <PopupDisplay popups={result.docs as never[]} />
  } catch (error) {
    console.error('Не удалось загрузить всплывающие окна:', error)
    return null
  }
}
