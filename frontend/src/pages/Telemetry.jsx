import { useMemo, useState } from 'react'
import { FlaskConical, Radio } from 'lucide-react'

import TelemetryFilters from '../components/telemetry/TelemetryFilters'
import TelemetrySummary from '../components/telemetry/TelemetrySummary'
import MetricChart from '../components/telemetry/MetricChart'

import { generateDemoTelemetry } from '../utils/demoTelemetry'

export default function Telemetry() {
  const [service, setService] = useState('all')
  const [range, setRange] = useState(60)
  const [demo, setDemo] = useState(false)

  const data = useMemo(
    () => demo ? generateDemoTelemetry(service, range) : [],
    [service, range, demo]
  )

  return (
    <div className="min-w-0 space-y-4">

      <section>
        <p className="brand-label mb-2">
          Operations / 04
        </p>

        <h1 className="page-title">
          Infrastructure telemetry
        </h1>

        <p className="mt-2 text-[13px] leading-relaxed text-secondary">
          Monitor request activity, latency distribution
          and service error rates.
        </p>
      </section>

      <section
        role="status"
        className={`panel flex items-center gap-4 p-4 ${
          demo ? 'border-warning/40' : ''
        }`}
      >
        {demo ? (
          <FlaskConical
            size={23}
            className="shrink-0 text-warning"
          />
        ) : (
          <Radio
            size={23}
            className="shrink-0 text-muted"
          />
        )}

        <div>
          <h2 className={`text-[14px] ${
            demo ? 'text-warning' : 'text-secondary'
          }`}>
            {demo
              ? 'Demo mode active'
              : 'Live telemetry unavailable'}
          </h2>

          <p className="mt-1 text-[12px] text-muted">
            {demo
              ? 'All displayed metrics are simulated and do not represent actual infrastructure health.'
              : 'Live metrics will become available after backend integration.'}
          </p>
        </div>
      </section>

      <TelemetryFilters
        service={service}
        onServiceChange={setService}
        range={range}
        onRangeChange={setRange}
        demo={demo}
        onDemoChange={setDemo}
      />

      <TelemetrySummary data={data} demo={demo} />

      <MetricChart
        title="Request throughput"
        description="Request activity across the selected observation window"
        data={data}
        demo={demo}
        unit=" req/s"
        series={[
          {
            key: 'requests',
            label: 'Requests',
            color: '#DFE5EB',
          },
        ]}
      />

      <div className="grid min-w-0 gap-4 xl:grid-cols-2">

        <MetricChart
          title="Latency distribution"
          description="P50, P95 and P99 response time percentiles"
          data={data}
          demo={demo}
          unit=" ms"
          series={[
            {
              key: 'p50',
              label: 'P50',
              color: '#969DAA',
            },
            {
              key: 'p95',
              label: 'P95',
              color: '#F5B942',
            },
            {
              key: 'p99',
              label: 'P99',
              color: '#EF233C',
            },
          ]}
        />

        <MetricChart
          title="Error rate"
          description="Percentage of unsuccessful requests"
          data={data}
          demo={demo}
          unit="%"
          series={[
            {
              key: 'errorRate',
              label: 'Error rate',
              color: '#EF233C',
            },
          ]}
        />

      </div>

      <footer className="border-t border-outline py-4 text-[11px] text-muted">
        FAULTSCOPE / TELEMETRY MODULE
        {' / '}
        {demo ? 'SIMULATED DATA' : 'INTEGRATION PENDING'}
      </footer>

    </div>
  )
}
