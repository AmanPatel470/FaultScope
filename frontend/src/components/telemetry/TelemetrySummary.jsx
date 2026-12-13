import {
  Activity,
  Timer,
  Gauge,
  TriangleAlert,
} from 'lucide-react'

import MetricCard from '../dashboard/MetricCard'

export default function TelemetrySummary({ data, demo }) {
  const latest = data[data.length - 1]

  return (
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

      <MetricCard
        label="Request throughput"
        value={demo ? latest?.requests ?? '—' : '—'}
        unit="req/s"
        description={demo ? 'Simulated latest sample' : 'Awaiting request metrics'}
        icon={Activity}
      />

      <MetricCard
        label="P95 latency"
        value={demo ? latest?.p95 ?? '—' : '—'}
        unit="ms"
        description={demo ? 'Simulated 95th percentile' : 'Awaiting latency metrics'}
        icon={Timer}
      />

      <MetricCard
        label="P99 latency"
        value={demo ? latest?.p99 ?? '—' : '—'}
        unit="ms"
        description={demo ? 'Simulated tail latency' : 'Awaiting latency metrics'}
        icon={Gauge}
      />

      <MetricCard
        label="Error rate"
        value={demo ? latest?.errorRate ?? '—' : '—'}
        unit="%"
        description={demo ? 'Simulated request errors' : 'Awaiting error metrics'}
        icon={TriangleAlert}
      />

    </section>
  )
}
