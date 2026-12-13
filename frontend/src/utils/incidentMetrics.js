const MINUTE = 60 * 1000

function average(values) {
  if (!values.length) return null

  return values.reduce(
    (total, value) => total + value,
    0
  ) / values.length
}

export function calculateIncidentMetrics(incidents) {
  const active = incidents.filter(
    (incident) => incident.status !== 'resolved'
  )

  const resolved = incidents.filter(
    (incident) => incident.status === 'resolved'
  )

  const critical = active.filter(
    (incident) => incident.severity === 'critical'
  )

  const detectionTimes = incidents
    .filter(
      (incident) =>
        Number.isFinite(incident.startedAt) &&
        Number.isFinite(incident.detectedAt) &&
        incident.detectedAt >= incident.startedAt
    )
    .map(
      (incident) =>
        (incident.detectedAt - incident.startedAt) /
        MINUTE
    )

  const resolutionTimes = resolved
    .filter(
      (incident) =>
        Number.isFinite(incident.resolvedAt) &&
        Number.isFinite(incident.detectedAt) &&
        incident.resolvedAt >= incident.detectedAt
    )
    .map(
      (incident) =>
        (incident.resolvedAt - incident.detectedAt) /
        MINUTE
    )

  return {
    total: incidents.length,
    active: active.length,
    critical: critical.length,
    resolved: resolved.length,
    mttd: average(detectionTimes),
    mttr: average(resolutionTimes),
  }
}

export function updateIncidentStatus(
  incident,
  nextStatus,
  timestamp = Date.now()
) {
  if (
    incident.status === 'open' &&
    nextStatus === 'investigating'
  ) {
    return {
      ...incident,
      status: nextStatus,
      acknowledgedAt: timestamp,
      timeline: [
        ...incident.timeline,
        {
          time: timestamp,
          message: 'Incident acknowledged by operator.',
        },
      ],
    }
  }

  if (
    incident.status === 'investigating' &&
    nextStatus === 'resolved'
  ) {
    return {
      ...incident,
      status: nextStatus,
      resolvedAt: timestamp,
      timeline: [
        ...incident.timeline,
        {
          time: timestamp,
          message: 'Incident marked as resolved by operator.',
        },
      ],
    }
  }

  return incident
}

export function formatMinutes(value) {
  if (value == null) return '—'

  return Number(value.toFixed(1)).toString()
}
