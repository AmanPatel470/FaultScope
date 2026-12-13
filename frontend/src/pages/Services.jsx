
import { useState } from 'react'

import {
  Layers3,
  CheckCircle2,
  CircleAlert,
  CircleHelp,
  SearchX,
} from 'lucide-react'

import MetricCard from '../components/dashboard/MetricCard'
import ServiceTable from '../components/dashboard/ServiceTable'
import SystemStatus from '../components/dashboard/SystemStatus'
import ServiceFilters from '../components/services/ServiceFilters'
import EmptyState from '../components/ui/EmptyState'

import useServiceHealth from '../hooks/useServiceHealth'
import { SERVICES } from '../constants/services'

export default function Services() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')

  const {
    data,
    isPending,
    isError,
    isFetching,
    dataUpdatedAt,
    refetch,
  } = useServiceHealth()

  const stale = isError && Boolean(data)

  const services =
    data?.services ??
    SERVICES.map((service) => ({
      ...service,
      status: 'unknown',
      latencyMs: null,
    }))

  // Never present outdated observations as current health.

  const displayedServices = services.map((service) => ({
    ...service,
    status: stale ? 'stale' : service.status,
  }))

  // Calculate service counts.

  const counts = {
    all: displayedServices.length,
    up: 0,
    down: 0,
    unknown: 0,
    stale: 0,
  }

  displayedServices.forEach((service) => {
    if (Object.hasOwn(counts, service.status)) {
      counts[service.status] += 1
    }
  })

  // Search and filter services.

  const query = search.trim().toLowerCase()

  const filteredServices = displayedServices.filter(
    (service) => {
      const searchableText = [
        service.id,
        service.name,
        service.role,
        service.port,
      ]
        .join(' ')
        .toLowerCase()

      const matchesSearch =
        searchableText.includes(query)

      const matchesStatus =
        status === 'all' || service.status === status

      return matchesSearch && matchesStatus
    }
  )

  const current = Boolean(data) && !isError

  function resetFilters() {
    setSearch('')
    setStatus('all')
  }

  return (
    <div className="min-w-0 space-y-4">

      {/* PAGE HEADER */}

      <section>
        <p className="brand-label mb-2">
          Operations / 02
        </p>

        <h1 className="page-title">
          Service registry
        </h1>

        <p className="mt-2 text-[13px] leading-relaxed text-secondary">
          Inspect registered microservices, monitor
          availability and investigate infrastructure health.
        </p>
      </section>

      {/* CONNECTION STATUS */}

      <SystemStatus
        data={data}
        isPending={isPending}
        isError={isError}
        dataUpdatedAt={dataUpdatedAt}
      />

      {/* HEALTH SUMMARY */}

      <section
        aria-label="Service health summary"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >

        <MetricCard
          label="Registered services"
          value={counts.all}
          description="Configured infrastructure"
          icon={Layers3}
        />

        <MetricCard
          label="Operational"
          value={current ? counts.up : '—'}
          description="Responding to health checks"
          icon={CheckCircle2}
        />

        <MetricCard
          label="Unavailable"
          value={current ? counts.down : '—'}
          description="Failed health checks"
          icon={CircleAlert}
        />

        <MetricCard
          label="Unverified"
          value={counts.unknown + counts.stale}
          description="Unknown or stale observations"
          icon={CircleHelp}
        />

      </section>

      {/* SERVICE REGISTRY */}

      <section className="panel min-w-0 overflow-hidden">

        <div className="space-y-5 p-5">

          <div>
            <h2 className="section-title">
              Infrastructure inventory
            </h2>

            <p className="mt-1 text-[12px] text-muted">
              Search and inspect registered services.
            </p>
          </div>

          <ServiceFilters
            search={search}
            onSearchChange={setSearch}
            status={status}
            onStatusChange={setStatus}
            onRefresh={() => refetch()}
            isFetching={isFetching}
            counts={counts}
          />

          <div
            aria-live="polite"
            className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted"
          >
            <span>
              Showing {filteredServices.length} of{' '}
              {services.length} services
            </span>

            {(search || status !== 'all') && (
              <button
                onClick={resetFilters}
                className="text-brand hover:underline"
              >
                Reset filters
              </button>
            )}
          </div>

        </div>

        {filteredServices.length > 0 ? (
          <ServiceTable
            services={filteredServices}
            stale={stale}
          />
        ) : (
          <EmptyState
            icon={SearchX}
            title="No matching services"
            description="Try another search term or change the selected health filter."
            action={
              <button
                onClick={resetFilters}
                className="
                  border border-outline px-4 py-2
                  text-[12px] text-secondary
                  hover:border-brand hover:text-brand
                "
              >
                Reset filters
              </button>
            }
          />
        )}

        <div className="flex flex-wrap justify-between gap-3 border-t border-outline px-5 py-4 text-[11px] text-muted">

          <span>
            HEALTH CHECK INTERVAL / 5 SEC
          </span>

          <span>
            LAST OBSERVATION /{' '}
            {dataUpdatedAt
              ? new Date(dataUpdatedAt).toLocaleTimeString()
              : 'NOT AVAILABLE'}
          </span>

        </div>

      </section>

      {/* HEALTH STATUS LEGEND */}

      <section className="panel p-5">

        <h2 className="section-title mb-4">
          Health status reference
        </h2>

        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">

          {[
            {
              label: 'Operational',
              color: 'bg-healthy',
              description: 'Service health check succeeded.',
            },
            {
              label: 'Unavailable',
              color: 'bg-critical',
              description: 'Service health check failed.',
            },
            {
              label: 'Unknown',
              color: 'bg-muted',
              description: 'Health has not been verified.',
            },
            {
              label: 'Stale',
              color: 'bg-warning',
              description: 'Previous observation is outdated.',
            },
          ].map((item) => (
            <div key={item.label}>

              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${item.color}`}
                />

                <span className="text-[13px] text-primary">
                  {item.label}
                </span>
              </div>

              <p className="mt-2 text-[12px] leading-relaxed text-muted">
                {item.description}
              </p>

            </div>
          ))}

        </div>

      </section>

    </div>
  )
}
