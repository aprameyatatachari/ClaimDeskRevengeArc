import { render } from '@testing-library/react'
import { screen } from '@testing-library/react'

import { SlaBadge } from './SlaBadge'

const NOW = new Date('2026-12-12T10:00:00Z')

describe('SlaBadge', () => {
  it('burns the fuse by the share of the SLA window already used', () => {
    const { container } = render(
      <SlaBadge
        sla={{ state: 'ok', hours_in_status: 12, deadline: '2026-12-13T22:00:00Z' }}
        now={NOW}
      />,
    )
    const fuse = container.querySelector<HTMLElement>('.sla-fuse')
    expect(fuse?.style.getPropertyValue('--burnt')).toBe('0.25')
    expect(screen.getByText('On track')).toBeInTheDocument()
  })

  it('shows a fully burnt fuse once breached', () => {
    const { container } = render(
      <SlaBadge
        sla={{ state: 'breached', hours_in_status: 80, deadline: '2026-12-11T10:00:00Z' }}
        now={NOW}
      />,
    )
    expect(
      container.querySelector<HTMLElement>('.sla-fuse')?.style.getPropertyValue('--burnt'),
    ).toBe('1')
    expect(screen.getByText('Breached')).toBeInTheDocument()
  })

  it('shows a dash and no fuse when the status runs no clock', () => {
    const { container } = render(
      <SlaBadge sla={{ state: 'none', hours_in_status: 0, deadline: null }} now={NOW} />,
    )
    expect(container.querySelector('.sla-fuse')).toBeNull()
    expect(screen.getByText('—')).toBeInTheDocument()
  })
})
