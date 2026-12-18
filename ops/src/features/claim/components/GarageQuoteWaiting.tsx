/** What ops see instead of the quotation form: senior ops enter estimate lines. */
export function GarageQuoteWaiting() {
  return (
    <section aria-labelledby="garage-wait-title" className="staff-panel">
      <h2 id="garage-wait-title" className="staff-panel-title">
        Garage quotation
      </h2>
      <p className="p-4 text-sm">
        Waiting for the partner garage&apos;s quotation. Senior ops enter its lines from the Garage
        quote view; the rules then run again.
      </p>
    </section>
  )
}
