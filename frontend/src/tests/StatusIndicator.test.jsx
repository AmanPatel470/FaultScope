import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import StatusIndicator from '../components/ui/StatusIndicator'

describe('StatusIndicator', () => {
  it.each([
    ['up', 'Operational'],
    ['down', 'Unavailable'],
    ['unknown', 'Unknown'],
    ['stale', 'Stale'],
    ['invalid', 'Unknown'],
  ])('renders %s correctly', (status, label) => {
    render(<StatusIndicator status={status} />)

    expect(screen.getByText(label)).toBeInTheDocument()
  })
})