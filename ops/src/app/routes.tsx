import { Suspense, type ReactNode } from 'react'
import { createBrowserRouter, Navigate } from 'react-router'

import { AppShell } from './AppShell'
import { WithStaff } from './WithStaff'
import { PageFallback } from './PageFallback'
import { AnalyticsPage, ClaimDetailPage, OutboxPage, QueuePage } from './pages'

const page = (element: ReactNode) => <Suspense fallback={<PageFallback />}>{element}</Suspense>

export const router = createBrowserRouter([
  {
    element: (
      <WithStaff>
        <AppShell />
      </WithStaff>
    ),
    children: [
      { index: true, element: page(<QueuePage />) },
      { path: 'claims/:claimId', element: page(<ClaimDetailPage />) },
      { path: 'analytics', element: page(<AnalyticsPage />) },
      { path: 'outbox', element: page(<OutboxPage />) },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])
