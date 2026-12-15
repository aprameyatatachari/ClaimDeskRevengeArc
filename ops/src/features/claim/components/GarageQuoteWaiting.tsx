/** What ops see instead of the quotation form: senior ops enter estimate lines. */
export function GarageQuoteWaiting() {
  return (
    <section aria-labelledby="garage-wait-title" className="border-ink border-2">
      <h2
        id="garage-wait-title"
        className="border-ink bg-paper-2 border-b-2 px-4 py-2 text-sm font-black"
      >
        Garage quotation
      </h2>
      <p className="p-4 text-sm">
        Waiting for the partner garage&apos;s quotation. Senior ops enter its lines from the Garage
        quote view; the rules then run again.
      </p>
    </section>
  )
}
