import {
  describe,
  it,
  expect,
} from 'vitest'

import {
  generateDemoIncidents,
} from '../utils/demoIncidents'

import {
  calculateIncidentMetrics,
  updateIncidentStatus,
  formatMinutes,
} from '../utils/incidentMetrics'

const NOW = 1760000000000

describe('Incident metrics', () => {
  it('handles an empty incident collection', () => {
    const metrics = calculateIncidentMetrics([])

    expect(metrics.total).toBe(0)
    expect(metrics.active).toBe(0)
    expect(metrics.mttd).toBeNull()
    expect(metrics.mttr).toBeNull()
  })

  it('counts active incidents', () => {
    const metrics = calculateIncidentMetrics(
      generateDemoIncidents(NOW)
    )

    expect(metrics.active).toBe(2)
  })

  it('counts unresolved critical incidents', () => {
    const metrics = calculateIncidentMetrics(
      generateDemoIncidents(NOW)
    )

    expect(metrics.critical).toBe(1)
  })

  it('counts resolved incidents', () => {
    const metrics = calculateIncidentMetrics(
      generateDemoIncidents(NOW)
    )

    expect(metrics.resolved).toBe(2)
  })

  it('calculates mean time to detect', () => {
    const metrics = calculateIncidentMetrics(
      generateDemoIncidents(NOW)
    )

    expect(metrics.mttd).toBe(2)
  })

  it('calculates mean time to resolve', () => {
    const metrics = calculateIncidentMetrics(
      generateDemoIncidents(NOW)
    )

    expect(metrics.mttr).toBe(17)
  })

  it('acknowledges an open incident', () => {
    const incident = generateDemoIncidents(NOW)[0]

    const updated = updateIncidentStatus(
      incident,
      'investigating',
      NOW
    )

    expect(updated.status).toBe('investigating')
    expect(updated.acknowledgedAt).toBe(NOW)

    expect(updated.timeline.length).toBe(
      incident.timeline.length + 1
    )
  })

  it('resolves an investigating incident', () => {
    const incident = generateDemoIncidents(NOW)[1]

    const updated = updateIncidentStatus(
      incident,
      'resolved',
      NOW
    )

    expect(updated.status).toBe('resolved')
    expect(updated.resolvedAt).toBe(NOW)
  })

  it('rejects invalid status transitions', () => {
    const incident = generateDemoIncidents(NOW)[0]

    const updated = updateIncidentStatus(
      incident,
      'resolved',
      NOW
    )

    expect(updated).toBe(incident)
  })

  it('formats unavailable metrics', () => {
    expect(formatMinutes(null)).toBe('—')
    expect(formatMinutes(2.56)).toBe('2.6')
  })
})
