import { createBrowserRouter, Navigate } from 'react-router'

import { AppShell } from './AppShell'
import { ClaimPage, FileClaimPage, MyClaimsPage } from './pages'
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
      { path: 'claims/:claimId', element: <WithSession render={() => <ClaimPage />} /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])
