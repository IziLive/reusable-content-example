import React from 'react'
import { CommentsClient } from './CommentsClient'
import './styles.css'
import { getCommentsCaptchaMode } from '@/utilities/getCommentsCaptchaMode'

interface CommentsBlockProps {
  title?: string | null
  pageID?: string | number
  disableInnerContainer?: boolean
}

export const CommentsBlock: React.FC<CommentsBlockProps> = ({
  title = 'Комментарии',
  pageID,
  disableInnerContainer = false,
}) => {
  if (!pageID) return null

  const captchaMode = getCommentsCaptchaMode() ?? 'invalid'

  return (
    <section className={disableInnerContainer ? 'comments-section' : 'container comments-section'}>
      {title ? <h2 className="comments-section__title">{title}</h2> : null}
      <CommentsClient pageID={String(pageID)} captchaMode={captchaMode} />
    </section>
  )
}
