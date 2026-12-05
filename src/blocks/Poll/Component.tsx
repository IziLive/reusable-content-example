import React from 'react'
import { PollClient } from './PollClient'

interface PollBlockProps {
  poll?: string | number | { id?: string | number; question?: string } | null
  disableInnerContainer?: boolean
}

export const PollBlock: React.FC<PollBlockProps> = ({ poll, disableInnerContainer = false }) => {
  const pollID = typeof poll === 'object' && poll ? poll.id : poll
  if (pollID == null) return null

  return (
    <section className={disableInnerContainer ? 'poll-section' : 'container poll-section'}>
      <PollClient pollID={String(pollID)} />
    </section>
  )
}
