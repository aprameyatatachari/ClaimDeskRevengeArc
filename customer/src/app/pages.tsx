import { lazy } from 'react'

// Each page is its own chunk, so sign-in doesn't download the claim form.
export const SignInPage = lazy(() =>
  import('@/features/session/components/SignInPage').then((m) => ({ default: m.SignInPage })),
)
export const LandingPage = lazy(() =>
  import('@/features/landing').then((m) => ({ default: m.LandingPage })),
)
export const AccountPage = lazy(() =>
  import('@/features/session/components/AccountPage').then((m) => ({ default: m.AccountPage })),
)
export const MyClaimsPage = lazy(() =>
  import('@/features/claims/components/MyClaimsPage').then((m) => ({ default: m.MyClaimsPage })),
)
export const ClaimPage = lazy(() =>
  import('@/features/claims/components/ClaimPage').then((m) => ({ default: m.ClaimPage })),
)
export const AssistantPage = lazy(() =>
  import('@/features/assistant/components/AssistantPage').then((m) => ({
    default: m.AssistantPage,
  })),
)
export const ClaimCheckPage = lazy(() =>
  import('@/features/claim-check/components/ClaimCheckPage').then((m) => ({
    default: m.ClaimCheckPage,
  })),
)
export const RoadsidePage = lazy(() =>
  import('@/features/roadside/components/RoadsidePage').then((m) => ({
    default: m.RoadsidePage,
  })),
)
export const FileClaimPage = lazy(() =>
  import('@/features/filing/components/FileClaimPage').then((m) => ({ default: m.FileClaimPage })),
)
