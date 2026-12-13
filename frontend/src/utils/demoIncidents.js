const MINUTE = 60 * 1000

export function generateDemoIncidents(now = Date.now()) {
  const scenarios = [
    {
      id: 'INC-001',
      title: 'Payment service degradation',
      service: 'Payment Service',
      severity: 'critical',
      status: 'open',
      metric: 'P95 latency',
      anomalyScore: 0.97,
      anomalyId: 'DEMO-ANM-001',
      started: 12,
      detected: 10,
      acknowledged: null,
      resolved: null,
      rootCause: 'Possible downstream payment provider timeout.',
      affectedServices: [
        'Payment Service',
        'Order Service',
        'API Gateway',
      ],
      description:
        'Elevated payment response latency may delay order processing.',
    },
    {
      id: 'INC-002',
      title: 'Authentication latency spike',
      service: 'Auth Service',
      severity: 'high',
      status: 'investigating',
      metric: 'P95 latency',
      anomalyScore: 0.89,
      anomalyId: 'DEMO-ANM-002',
      started: 25,
      detected: 22,
      acknowledged: 20,
      resolved: null,
      rootCause: 'Possible authentication resource saturation.',
      affectedServices: [
        'Auth Service',
        'API Gateway',
      ],
      description:
        'Authentication requests are experiencing abnormal response times.',
    },
    {
      id: 'INC-003',
      title: 'Inventory request failures',
      service: 'Inventory Service',
      severity: 'medium',
      status: 'resolved',
      metric: 'Error rate',
      anomalyScore: 0.76,
      anomalyId: 'DEMO-ANM-003',
      started: 60,
      detected: 58,
      acknowledged: 55,
      resolved: 40,
      rootCause: 'Possible inventory database connection instability.',
      affectedServices: [
        'Inventory Service',
        'Order Service',
        'API Gateway',
      ],
      description:
        'Inventory operations experienced intermittent request failures.',
    },
    {
      id: 'INC-004',
      title: 'Notification delivery delays',
      service: 'Notification Service',
      severity: 'low',
      status: 'resolved',
      metric: 'Request throughput',
      anomalyScore: 0.61,
      anomalyId: 'DEMO-ANM-004',
      started: 95,
      detected: 94,
      acknowledged: 92,
      resolved: 78,
      rootCause: 'Possible notification processing backlog.',
      affectedServices: [
        'Notification Service',
        'Order Service',
        'API Gateway',
      ],
      description:
        'Notification processing throughput temporarily decreased.',
    },
  ]

  return scenarios.map((scenario) => {
    const startedAt = now - scenario.started * MINUTE
    const detectedAt = now - scenario.detected * MINUTE

    const acknowledgedAt =
      scenario.acknowledged == null
        ? null
        : now - scenario.acknowledged * MINUTE

    const resolvedAt =
      scenario.resolved == null
        ? null
        : now - scenario.resolved * MINUTE

    const timeline = [
      {
        time: startedAt,
        message: 'Abnormal metric behaviour observed.',
      },
      {
        time: detectedAt,
        message: 'Simulated anomaly detected.',
      },
      {
        time: detectedAt,
        message: 'Dependency exposure evaluated.',
      },
    ]

    if (acknowledgedAt != null) {
      timeline.push({
        time: acknowledgedAt,
        message: 'Incident acknowledged by operator.',
      })
    }

    if (resolvedAt != null) {
      timeline.push({
        time: resolvedAt,
        message: 'Incident marked as resolved.',
      })
    }

    return {
      ...scenario,
      startedAt,
      detectedAt,
      acknowledgedAt,
      resolvedAt,
      timeline,
      source: 'simulated',
    }
  })
}
