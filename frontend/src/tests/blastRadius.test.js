import { describe, expect, it } from 'vitest'

import { calculateBlastRadius } from '../utils/blastRadius'

const nodes = [
  { id: 'gateway' },
  { id: 'auth' },
  { id: 'order' },
  { id: 'payment' },
  { id: 'inventory' },
  { id: 'notification' },
]

const dependencies = [
  { source: 'gateway', target: 'auth' },
  { source: 'gateway', target: 'order' },
  { source: 'order', target: 'payment' },
  { source: 'order', target: 'inventory' },
  { source: 'order', target: 'notification' },
]

describe('calculateBlastRadius', () => {
  it('identifies direct dependents', () => {
    const result = calculateBlastRadius(
      nodes, dependencies, 'payment'
    )

    expect(result.direct.map(n => n.id))
      .toEqual(['order'])
  })

  it('identifies indirect dependents', () => {
    const result = calculateBlastRadius(
      nodes, dependencies, 'payment'
    )

    expect(result.indirect.map(n => n.id))
      .toEqual(['gateway'])
  })

  it('calculates total exposure correctly', () => {
    const result = calculateBlastRadius(
      nodes, dependencies, 'payment'
    )

    expect(result.exposure).toBe(50)
  })

  it('does not incorrectly affect sibling services', () => {
    const result = calculateBlastRadius(
      nodes, dependencies, 'payment'
    )

    expect(result.unaffected.map(n => n.id))
      .toContain('inventory')
  })

  it('calculates the shortest dependency path', () => {
    const result = calculateBlastRadius(
      nodes, dependencies, 'payment'
    )

    const gateway = result.nodes.find(
      n => n.id === 'gateway'
    )

    expect(gateway.path).toEqual([
      'gateway', 'order', 'payment',
    ])

    expect(gateway.distance).toBe(2)
  })

  it('handles a service without dependents', () => {
    const result = calculateBlastRadius(
      nodes, dependencies, 'gateway'
    )

    expect(result.affected).toHaveLength(0)
    expect(result.exposure).toBe(17)
  })

  it('handles circular dependencies', () => {
    const circular = [
      ...dependencies,
      { source: 'payment', target: 'gateway' },
    ]

    const result = calculateBlastRadius(
      nodes, circular, 'payment'
    )

    expect(result.affected).toHaveLength(2)
    expect(result.exposure).toBe(50)
  })

  it('rejects unknown service IDs', () => {
    expect(
      calculateBlastRadius(
        nodes, dependencies, 'unknown'
      )
    ).toBeNull()
  })

  it('ignores invalid dependency endpoints', () => {
    const invalid = [
      ...dependencies,
      { source: 'missing', target: 'payment' },
    ]

    const result = calculateBlastRadius(
      nodes, invalid, 'payment'
    )

    expect(result.affected).toHaveLength(2)
  })
})
