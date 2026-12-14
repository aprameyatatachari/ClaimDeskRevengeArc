import { render, screen, within } from '@testing-library/react'

import { BarList } from './BarList'

describe('BarList', () => {
  it('writes every value beside its bar so nothing depends on bar length alone', () => {
    render(
      <BarList
        label="Rules matched"
        items={[
          { label: 'R7', value: 5 },
          { label: 'R3', value: 2 },
        ]}
      />,
    )

    const list = screen.getByRole('list', { name: 'Rules matched' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(2)
    expect(within(list).getByText('5')).toBeInTheDocument()
  })

  it('says so when there is nothing to show', () => {
    render(<BarList label="Flags" items={[]} />)

    expect(screen.getByText('No data yet.')).toBeInTheDocument()
  })
})
