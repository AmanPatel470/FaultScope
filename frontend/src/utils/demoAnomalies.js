export const SEVERITIES = [
  'critical',
  'high',
  'medium',
  'low',
]

export const SEVERITY_STYLES = {
  critical: 'border-critical/30 bg-critical/10 text-critical',
  high: 'border-warning/30 bg-warning/10 text-warning',
  medium: 'border-info/30 bg-info/10 text-info',
  low: 'border-outline bg-elevated text-secondary',
}

export function generateDemoAnomalies() {
  const now = Date.now()

  const events = [
    {
      service: 'Payment Service',
      metric: 'P95 latency',
      severity: 'critical',
      score: 0.97,
      observed: 1240,
      expected: 120,
      unit: 'ms',
      minutesAgo: 2,
      description:
        'Response latency significantly exceeds the expected baseline.',
      investigation:
        'Inspect downstream payment providers, timeout configuration and connection pools.',
    },
    {
      service: 'Order Service',
      metric: 'Error rate',
      severity: 'high',
      score: 0.89,
      observed: 12.4,
      expected: 0.8,
      unit: '%',
      minutesAgo: 7,
      description:
        'The percentage of unsuccessful requests has increased abnormally.',
      investigation:
        'Inspect failed requests, downstream dependencies and recent deployments.',
    },
    {
      service: 'Inventory Service',
      metric: 'Request throughput',
      severity: 'medium',
      score: 0.74,
      observed: 35,
      expected: 150,
      unit: 'req/s',
      minutesAgo: 14,
      description:
        'Request throughput is below the expected operating baseline.',
      investigation:
        'Inspect upstream traffic, resource saturation and service availability.',
    },
    {
      service: 'Auth Service',
      metric: 'P95 latency',
      severity: 'high',
      score: 0.86,
      observed: 420,
      expected: 65,
      unit: 'ms',
      minutesAgo: 21,
      description:
        'Authentication requests are taking longer than expected.',
      investigation:
        'Inspect authentication middleware and credential verification latency.',
    },
    {
      service: 'API Gateway',
      metric: 'Request throughput',
      severity: 'low',
      score: 0.58,
      observed: 340,
      expected: 250,
      unit: 'req/s',
      minutesAgo: 34,
      description:
        'Incoming request activity is above the expected baseline.',
      investigation:
        'Review traffic patterns and determine whether the increase is expected.',
    },
    {
      service: 'Notification Service',
      metric: 'Error rate',
      severity: 'medium',
      score: 0.76,
      observed: 5.2,
      expected: 0.5,
      unit: '%',
      minutesAgo: 46,
      description:
        'Notification delivery errors exceed the expected baseline.',
      investigation:
        'Inspect delivery provider responses and retry behaviour.',
    },
  ]

  return events.map((event, index) => ({
    ...event,
    id: `ANM-${String(index + 1).padStart(3, '0')}`,
    timestamp: now - event.minutesAgo * 60000,
    source: 'simulated',
  }))
}
