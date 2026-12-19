import { createBrowserRouter, Navigate } from 'react-router'

import { AppShell } from './AppShell'
import {
  AccountPage,
  AssistantPage,
  ClaimCheckPage,
  ClaimPage,
  FileClaimPage,
  LandingPage,
  MyClaimsPage,
  RoadsidePage,
} from './pages'
import { WithSession } from './WithSession'

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      {
        index: true,
        element: (
          <WithSession
            render={(session) => <MyClaimsPage session={session} />}
            signedOut={<LandingPage />}
          />
        ),
      },
      // Signed-in visitors have nothing to do here, so they go to their claims.
      { path: 'sign-in', element: <WithSession render={() => <Navigate to="/" replace />} /> },
      {
        path: 'claims/new',
        element: (
          <WithSession
            render={(session) => <FileClaimPage key={session.policy.policy_no} session={session} />}
          />
        ),
      },
      {
        path: 'roadside',
        element: (
          <WithSession
            render={(session) => <RoadsidePage key={session.policy.policy_no} session={session} />}
          />
        ),
      },
      {
        path: 'should-i-claim',
        element: (
          <WithSession
            render={(session) => (
              <ClaimCheckPage key={session.policy.policy_no} session={session} />
            )}
          />
        ),
      },
      {
        path: 'account',
        element: <WithSession render={(session) => <AccountPage session={session} />} />,
      },
      { path: 'assistant', element: <WithSession render={() => <AssistantPage />} /> },
      { path: 'claims/:claimId', element: <WithSession render={() => <ClaimPage />} /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])
