import { Suspense, type ReactNode } from 'react'

import { PageMessage } from '@/shared/components/PageMessage'
import type { Session } from '@/features/session/api'
import { useSession } from '@/features/session/use-session'

import { PageFallback } from './PageFallback'
import { SignInPage } from './pages'

type Props = {
  render: (session: Session) => ReactNode
  /** What a signed-out visitor sees instead. Sign-in unless the route says otherwise. */
  signedOut?: ReactNode
}

/** Renders the page only for a signed-in customer; everyone else sees `signedOut`. */
export function WithSession({ render, signedOut = <SignInPage /> }: Props) {
  const session = useSession()
  if (session.isPending) return <PageFallback />
  if (session.isError)
    return (
      <div className="mx-auto max-w-6xl px-4 py-8">
        <PageMessage
          title="ClaimDesk isn't responding"
          detail={session.error.message}
          actionLabel="Try again"
          onAction={() => void session.refetch()}
        />
      </div>
    )
  return (
    <Suspense fallback={<PageFallback />}>
      {session.data ? render(session.data) : signedOut}
    </Suspense>
  )
}
