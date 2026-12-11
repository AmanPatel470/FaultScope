import {
  Activity,
  Layers3,
  Timer,
  Radar,
  Network,
  ArrowUpRight,
  Radio,
  CircleAlert,
} from 'lucide-react'

import { Link } from 'react-router-dom'

import MetricCard from '../components/dashboard/MetricCard'
import ServiceTable from '../components/dashboard/ServiceTable'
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

  const connectionLabel = isPending
    ? 'Connecting'
    : isError
      ? 'Disconnected'
      : data?.partial
        ? 'Partial connection'
        : data?.unhealthy > 0
          ? 'Degraded infrastructure'
          : data?.unknown > 0
            ? 'Health partially verified'
            : 'All systems operational'

  const connectionColor = isPending
    ? 'text-muted'
    : isError
      ? 'text-critical'
      : data?.partial || data?.unhealthy > 0 || data?.unknown > 0
        ? 'text-warning'
        : 'text-healthy'

  return (
    <div className="space-y-6">

      {/* Page heading */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-brand">
            Operations / 01
          </p>

          <h1 className="page-title">System overview</h1>

          <p className="mt-2 text-[13px] text-secondary">
            Monitor infrastructure health, detect anomalies
            and investigate service failures.
          </p>
        </div>

        <div
          role="status"
          className="flex items-center gap-2 rounded-md border border-outline bg-surface px-3 py-2"
        >
          <Radio size={14} className={connectionColor} />

          <span className={`text-[11px] ${connectionColor}`}>
            {connectionLabel}
          </span>
        </div>
      </section>

      {/* Connection warning */}
      {isError && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-panel border border-warning/25 bg-warning/5 p-4 text-[12px] text-warning"
        >
          <CircleAlert size={17} className="shrink-0" />

          Gateway connection unavailable.
          {stale
            ? ' Showing last known service observations.'
            : ' Service health cannot be verified.'}
        </div>
      )}

      {/* Partial response warning */}
      {current && data.partial && (
        <div
          role="status"
          className="rounded-panel border border-warning/25 bg-warning/5 p-4 text-[12px] text-warning"
        >
          Some service health information could not be retrieved.
        </div>
      )}

      {/* Metrics */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

        <MetricCard
          label="Operational services"
          value={current ? `${data.healthy}/${data.total}` : '—'}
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
          description="30-second observation window"
          icon={Timer}
        />

        <MetricCard
          label="Active anomalies"
          value="—"
          description="Awaiting detector connection"
          icon={Radar}
        />
      </section>

      {/* Monitoring panels */}
      <section className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">

        <article className="panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-outline p-5">
            <div>
              <h2 className="section-title">
                Request throughput
              </h2>

              <p className="mt-1 text-[11px] text-muted">
                Service request activity
              </p>
            </div>

            <Activity size={17} className="text-muted" />
          </div>

          <div className="relative flex min-h-[280px] items-center justify-center">
            <div className="dot-grid absolute inset-0 opacity-35" />

            <div className="relative text-center">
              <Activity
                size={26}
                strokeWidth={1.2}
                className="mx-auto mb-3 text-muted"
              />

              <p className="text-[13px] text-secondary">
                No telemetry connected
              </p>

              <p className="mt-1 text-[11px] text-muted">
                Live metrics will appear here
              </p>
            </div>
          </div>
        </article>

        <article className="panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-outline p-5">
            <div>
              <h2 className="section-title">
                Service topology
              </h2>

              <p className="mt-1 text-[11px] text-muted">
                Dependency intelligence
              </p>
            </div>

            <Link
              to="/topology"
              aria-label="Open topology"
              className="text-muted hover:text-brand"
            >
              <ArrowUpRight size={17} />
            </Link>
          </div>

          <div className="dot-grid flex min-h-[280px] flex-col items-center justify-center gap-3 p-5">
            <Network
              size={40}
              strokeWidth={1}
              className="text-brand"
            />

            <p className="text-[13px] text-secondary">
              Dependency graph
            </p>

            <p className="text-center text-[11px] text-muted">
              Interactive topology will be connected to
              the Blast Radius Engine.
            </p>
          </div>
        </article>
      </section>

      {/* Live service registry */}
      <section className="panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-outline p-5">
          <div>
            <h2 className="section-title">
              Service registry
            </h2>

            <p className="mt-1 text-[11px] text-muted">
              Automatic health checks every five seconds
            </p>
          </div>

          <Link
            to="/services"
            className="flex items-center gap-1 text-[12px] text-brand"
          >
            View services
            <ArrowUpRight size={14} />
          </Link>
        </div>

        <ServiceTable
          services={services}
          stale={stale}
        />

        <div className="flex flex-wrap justify-between gap-2 border-t border-outline px-5 py-3 font-mono text-[10px] text-muted">
          <span>{SERVICES.length} configured services</span>

          <span>
            Last successful fetch:{' '}
            {dataUpdatedAt
              ? new Date(dataUpdatedAt).toLocaleTimeString()
              : '—'}
          </span>
        </div>
      </section>

      {/* Footer */}
      <footer className="flex flex-wrap justify-between gap-2 border-t border-outline pt-4 font-mono text-[10px] text-muted">
        <span>
          FAULTSCOPE — INFRASTRUCTURE INTELLIGENCE
        </span>

        <span className={connectionColor}>
          {connectionLabel.toUpperCase()}
        </span>
      </footer>
    </div>
  )
}