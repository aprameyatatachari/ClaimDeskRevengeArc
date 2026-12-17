/** The customer's words when a partner garage will quote the repair. */
export const CASHLESS_PAYOUT_TEXT =
  'We have filed your claim and your payout status will be updated once we have the quotation from our partner garage.'
export const CASHLESS_FILING_TEXT =
  'This is a cashless partner garage. It sends its quotation to us and we settle the bill with them directly, so you don’t need a repair estimate. Your payout is confirmed once we have their quotation.'
export const ESTIMATE_PENDING_TEXT =
  'Your payout will be confirmed once the repair estimate is provided.'

type Props = {
  /** The repair is at a partner garage, which sends the quotation itself. */
  cashless: boolean
  /** True on the claim page, after filing; false while the claim is being filled in. */
  isFiled: boolean
  className?: string
}

/** Stands in for the payout while there's no estimate yet, so nobody reads it as ₹0. */
export function PayoutPendingNote({ cashless, isFiled, className }: Props) {
  const text = cashless
    ? isFiled
      ? CASHLESS_PAYOUT_TEXT
      : CASHLESS_FILING_TEXT
    : ESTIMATE_PENDING_TEXT
  return (
    <div
      className={className ? `receipt-pending ${className}` : 'receipt-pending'}
      data-cashless={cashless || undefined}
    >
      <p className="receipt-title">{cashless ? 'Cashless repair' : 'Payout'}</p>
      <p className="font-display mt-2 text-2xl font-semibold tracking-tight">To be confirmed</p>
      {cashless ? (
        <p className="text-graphite mt-1 text-sm">Supplied by: the partner garage</p>
      ) : null}
      <p className="mt-3 text-sm">{text}</p>
    </div>
  )
}
