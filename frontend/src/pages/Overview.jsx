
import {
  Activity,
  Layers3,
  Timer,
  Radar,
  ArrowUpRight,
} from 'lucide-react'

import { Link } from 'react-router-dom'

import MetricCard from '../components/dashboard/MetricCard'
import ServiceTable from '../components/dashboard/ServiceTable'
import SystemStatus from '../components/dashboard/SystemStatus'
import ThroughputChart from '../components/dashboard/ThroughputChart'
import TopologyPreview from '../components/dashboard/TopologyPreview'
import AnomalyFeed from '../components/dashboard/AnomalyFeed'

import useServiceHealth from '../hooks/useServiceHealth'
import { SERVICES } from '../constants/services'

export default function Overview() {
  const {
    data,
    isPending,
    isError,
    dataUpdatedAt,
  } = useServiceHealth()

  const services =
    data?.services ??
    SERVICES.map((service) => ({
      ...service,
      status: 'unknown',
      latencyMs: null,
    }))

  const stale = isError && Boolean(data)
  const current = Boolean(data) && !isError

  return (
    <div className="min-w-0 space-y-4">

      {/* PAGE HEADER */}

      <section>
        <p className="brand-label mb-2">
          Operations / 01
        </p>

        <h1 className="page-title">
          System overview
        </h1>

        <p className="mt-2 text-[13px] leading-relaxed text-secondary">
          Monitor infrastructure health, detect anomalies
          and investigate service failures.
        </p>
      </section>

      {/* SYSTEM STATUS */}

      <SystemStatus
        data={data}
        isPending={isPending}
        isError={isError}
        dataUpdatedAt={dataUpdatedAt}
      />

      {/* KEY PERFORMANCE INDICATORS */}

      <section
        aria-label="Infrastructure metrics"
        className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >

        <MetricCard
          label="Operational services"
          value={
            current
              ? `${data.healthy}/${data.total}`
              : '—'
          }
          description={
            current
              ? `${data.unhealthy} unavailable · ${data.unknown} unknown`
              : `${SERVICES.length} configured services`
          }
          icon={Layers3}
        />

        <MetricCard
          label="Request throughput"
          value="—"
          unit="req/s"
          description="Awaiting live telemetry"
          icon={Activity}
        />

        <MetricCard
          label="P95 latency"
          value="—"
          unit="ms"
          description="Awaiting latency observations"
          icon={Timer}
        />

        <MetricCard
          label="Active anomalies"
          value="—"
          description="Awaiting detector connection"
          icon={Radar}
        />

      </section>

      {/* TELEMETRY AND TOPOLOGY */}

      <section
        aria-label="Infrastructure monitoring"
        className="grid min-w-0 gap-4 xl:grid-cols-[1.5fr_1fr]"
      >
        <ThroughputChart />
        <TopologyPreview />
      </section>

      {/* SERVICE REGISTRY */}

      <section className="panel overflow-hidden">

        <div className="flex flex-wrap items-center justify-between gap-3 p-5">

          <div>
            <h2 className="section-title">
              Service registry
            </h2>

            <p className="mt-1 text-[12px] text-muted">
              Automatic health checks every five seconds
            </p>
          </div>

          <Link
            to="/services"
            className="inline-flex items-center gap-2 border border-outline px-3 py-2 text-[12px] text-secondary hover:border-brand hover:text-brand"
          >
            View services
            <ArrowUpRight size={14} />
          </Link>

        </div>

        {stale && (
          <p
            role="status"
            className="px-5 pb-3 text-[12px] text-warning"
          >
            Connection lost. Showing last known observations.
          </p>
        )}

        <ServiceTable
          services={services}
          stale={stale}
        />

        <div className="flex flex-wrap justify-between gap-3 border-t border-outline px-5 py-4 font-mono text-[11px] text-muted">

          <span>
            {SERVICES.length} configured services
          </span>

          <span>
            Last observation:{' '}
            {dataUpdatedAt
              ? new Date(dataUpdatedAt).toLocaleTimeString()
              : 'Not available'}
          </span>

        </div>

      </section>

      {/* ANOMALY ACTIVITY */}

      <AnomalyFeed />

      {/* FOOTER */}

      <footer className="flex flex-wrap justify-between gap-3 border-t border-outline py-4 font-mono text-[11px] text-muted">

        <span>
          FAULTSCOPE / INFRASTRUCTURE INTELLIGENCE
        </span>

        <span>
          DETECT / ANALYZE / CONTAIN
        </span>

      </footer>

    </div>
  )
}
