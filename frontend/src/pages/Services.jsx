import {
  Layers3,
  CheckCircle2,
  CircleAlert,
  CircleHelp,
  RefreshCw,
  Radio,
} from 'lucide-react'

import useServiceHealth from '../hooks/useServiceHealth'
import { SERVICES } from '../constants/services'
import MetricCard from '../components/dashboard/MetricCard'
import ServiceTable from '../components/dashboard/ServiceTable'

export default function Services() {
  const {
    data,
    isPending,
    isError,
    isFetching,
    refetch,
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
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-brand">
            Operations / 02
          </p>

          <h1 className="page-title">Services</h1>

          <p className="mt-2 text-[13px] text-secondary">
            Monitor microservice availability and health.
          </p>
        </div>

        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="flex items-center gap-2 rounded-md border border-outline bg-surface px-3 py-2 text-[12px] text-secondary transition-colors hover:border-brand hover:text-primary"
        >
          <RefreshCw
            size={14}
            className={isFetching ? 'animate-spin' : ''}
          />

          Refresh
        </button>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Configured services"
          value={SERVICES.length}
          description="Registered infrastructure"
          icon={Layers3}
        />

        <MetricCard
          label="Operational"
          value={current ? data.healthy : '—'}
          description="Responding to health checks"
          icon={CheckCircle2}
        />

        <MetricCard
          label="Unavailable"
          value={current ? data.unhealthy : '—'}
          description="Reported unhealthy services"
          icon={CircleAlert}
        />

        <MetricCard
          label="Unknown"
          value={current ? data.unknown : '—'}
          description="Unverified service health"
          icon={CircleHelp}
        />
      </section>

      {isError && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-panel border border-warning/25 bg-warning/5 p-4 text-[12px] text-warning"
        >
          <CircleAlert size={17} className="shrink-0" />

          Gateway health is unavailable.
          {stale
            ? ' Showing last known observations.'
            : ' Service statuses cannot be verified.'}
        </div>
      )}

      {current && data.partial && (
        <div
          role="status"
          className="rounded-panel border border-warning/25 bg-warning/5 p-4 text-[12px] text-warning"
        >
          Partial health response. Some services could not be verified.
        </div>
      )}

      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline p-5">
          <div>
            <h2 className="section-title">Service registry</h2>

            <p className="mt-1 text-[11px] text-muted">
              Automatic health checks every five seconds
            </p>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-muted">
            <Radio
              size={14}
              className={
                current && !data.partial
                  ? 'text-healthy'
                  : 'text-muted'
              }
            />

            {isPending
              ? 'Connecting'
              : isError
                ? 'Disconnected'
                : data?.partial
                  ? 'Partial connection'
                  : 'Live monitoring'}
          </div>
        </div>

        <ServiceTable services={services} stale={stale} />

        <div className="flex flex-wrap justify-between gap-2 border-t border-outline px-5 py-3 font-mono text-[10px] text-muted">
          <span>{services.length} configured services</span>

          <span>
            Last successful fetch:{' '}
            {dataUpdatedAt
              ? new Date(dataUpdatedAt).toLocaleTimeString()
              : '—'}
          </span>
        </div>
      </section>
    </div>
  )
}