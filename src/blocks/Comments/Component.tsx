import React from 'react'
import { CommentsClient } from './CommentsClient'
import './styles.css'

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

  return (
    <section className={disableInnerContainer ? 'comments-section' : 'container comments-section'}>
      {title ? <h2 className="comments-section__title">{title}</h2> : null}
      <CommentsClient pageID={String(pageID)} />
    </section>
  )
}
