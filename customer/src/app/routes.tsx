import { createBrowserRouter, Navigate } from 'react-router'

import { AppShell } from './AppShell'
import { AccountPage, AssistantPage, ClaimPage, FileClaimPage, MyClaimsPage } from './pages'
import { WithSession } from './WithSession'

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      {
        index: true,
        element: <WithSession render={(session) => <MyClaimsPage session={session} />} />,
      },
      {
        path: 'claims/new',
        element: <WithSession render={(session) => <FileClaimPage session={session} />} />,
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
