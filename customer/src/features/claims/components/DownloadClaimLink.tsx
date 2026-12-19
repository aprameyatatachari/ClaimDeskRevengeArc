import { Download } from 'lucide-react'

import { Button } from '@/shared/ui/button'

import { claimPdfUrl } from '../api'

/** Save the claim as a PDF, for the garage, a bank or the customer's own records. */
export function DownloadClaimLink({ claimId }: { claimId: string }) {
  return (
    <Button asChild variant="outline" className="justify-self-start">
      <a href={claimPdfUrl(claimId)} download={`ClaimDesk-${claimId}.pdf`}>
        <Download aria-hidden="true" />
        Download as PDF
      </a>
    </Button>
  )
}
