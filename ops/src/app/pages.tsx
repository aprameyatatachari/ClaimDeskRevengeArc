import { lazy } from 'react'

// Each page is its own chunk; recharts only loads with Analytics.
export const QueuePage = lazy(() =>
  import('@/features/queue/components/QueuePage').then((m) => ({ default: m.QueuePage })),
)
export const ClaimDetailPage = lazy(() =>
  import('@/features/claim/components/ClaimDetailPage').then((m) => ({
    default: m.ClaimDetailPage,
  })),
)
export const AnalyticsPage = lazy(() =>
  import('@/features/analytics/components/AnalyticsPage').then((m) => ({
    default: m.AnalyticsPage,
  })),
)
export const OutboxPage = lazy(() =>
  import('@/features/outbox/components/OutboxPage').then((m) => ({ default: m.OutboxPage })),
)
// The admin console is one chunk: only admins ever load it.
const admin = () => import('@/features/admin')
export const AdminPage = lazy(() => admin().then((m) => ({ default: m.AdminPage })))
export const PoliciesPage = lazy(() => admin().then((m) => ({ default: m.PoliciesPage })))
export const GaragesPage = lazy(() => admin().then((m) => ({ default: m.GaragesPage })))
export const CustomersPage = lazy(() => admin().then((m) => ({ default: m.CustomersPage })))
