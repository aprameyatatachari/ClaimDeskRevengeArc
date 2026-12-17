import { render, screen } from '@testing-library/react'

import type { HistoryEvent } from '../types'
import { HistoryList } from './HistoryList'

const event = (eventId: number, eventType: string): HistoryEvent => ({
  event_id: eventId,
  at: `2026-12-0${eventId}T10:00:00Z`,
  actor: 'ops',
  event_type: eventType,
  from_status: null,
  to_status: null,
  public_message: null,
  internal_note: null,
})

describe('HistoryList', () => {
  it('shows the two newest events and folds the rest', () => {
    render(
      <HistoryList events={[event(1, 'FILED'), event(2, 'IMPORTED'), event(3, 'SLA_BREACH')]} />,
    )
    expect(screen.getByText('1 earlier event')).toBeInTheDocument()
    const visible = screen
      .getAllByRole('listitem')
      .filter((item) => item.checkVisibility?.() ?? true)
    expect(visible[0]).toHaveTextContent('SLA_BREACH')
  })

  it('has nothing to fold when there are only two events', () => {
    render(<HistoryList events={[event(1, 'FILED'), event(2, 'IMPORTED')]} />)
    expect(screen.queryByText(/earlier event/)).not.toBeInTheDocument()
  })
})
