import { render, screen } from '@testing-library/react'

import { DownloadClaimLink } from './DownloadClaimLink'

describe('DownloadClaimLink', () => {
  it('saves the claim under its reference', () => {
    render(<DownloadClaimLink claimId="CL-0201" />)

    const link = screen.getByRole('link', { name: 'Download as PDF' })
    expect(link).toHaveAttribute('href', '/api/customer/claims/CL-0201/pdf')
    expect(link).toHaveAttribute('download', 'ClaimDesk-CL-0201.pdf')
  })
})
