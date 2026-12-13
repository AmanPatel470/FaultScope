import { useState } from 'react'

import {
  Layers3,
  GitFork,
  CheckCircle2,
  CircleHelp,
  RotateCcw,
} from 'lucide-react'

import MetricCard from '../components/dashboard/MetricCard'
import SystemStatus from '../components/dashboard/SystemStatus'
import ServiceGraph from '../components/graph/ServiceGraph'
import ServiceInspector from '../components/graph/ServiceInspector'

import useServiceHealth from '../hooks/useServiceHealth'

import { SERVICES } from '../constants/services'

import {
  TOPOLOGY_LAYOUT,
  TOPOLOGY_DEPENDENCIES,
} from '../constants/topology'

export default function Topology() {
  const [selectedId, setSelectedId] = useState(null)
  const [graphVersion, setGraphVersion] = useState(0)

  const {
    data,
    isPending,
    isError,
    dataUpdatedAt,
  } = useServiceHealth()

  const stale = isError && Boolean(data)
  const current = Boolean(data) && !isError

  const services = (
    data?.services ??
    SERVICES.map((service) => ({
      ...service,
      status: 'unknown',
      latencyMs: null,
    }))
  ).map((service) => ({
    ...service,
    status: stale ? 'stale' : service.status,
  }))

  const unverified = services.filter(
    (service) =>
      service.status === 'unknown' ||
      service.status === 'stale'
  ).length

  function resetGraph() {
    setSelectedId(null)
    setGraphVersion((version) => version + 1)
  }

  return (
    <div className="min-w-0 space-y-4">

      {/* PAGE HEADER */}

      <section>
        <p className="brand-label mb-2">
          Operations / 03
        </p>

        <h1 className="page-title">
          Service topology
        </h1>

        <p className="mt-2 text-[13px] leading-relaxed text-secondary">
          Visualize service dependencies and inspect
          infrastructure health across the system.
        </p>
      </section>

      <SystemStatus
        data={data}
        isPending={isPending}
        isError={isError}
        dataUpdatedAt={dataUpdatedAt}
      />

      {/* TOPOLOGY METRICS */}

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">

        <MetricCard
          label="Service nodes"
          value={TOPOLOGY_LAYOUT.length}
          description="Configured architecture"
          icon={Layers3}
        />

        <MetricCard
          label="Dependencies"
          value={TOPOLOGY_DEPENDENCIES.length}
          description="Configured preview connections"
          icon={GitFork}
        />

        <MetricCard
          label="Operational"
          value={current ? data.healthy : '—'}
          description="Verified service health"
          icon={CheckCircle2}
        />

        <MetricCard
          label="Unverified"
          value={unverified}
          description="Unknown or stale health"
          icon={CircleHelp}
        />

      </section>

      {/* GRAPH AND INSPECTOR */}

      <section className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_290px]">

        <article className="panel min-w-0 overflow-hidden">

          <div className="flex flex-wrap items-center justify-between gap-3 p-5">

            <div>
              <h2 className="section-title">
                Dependency graph
              </h2>

              <p className="mt-1 text-[12px] text-muted">
                Static architecture preview
              </p>
            </div>

            <button
              onClick={resetGraph}
              className="inline-flex items-center gap-2 border border-outline px-3 py-2 text-[12px] text-secondary hover:border-brand hover:text-brand"
            >
              <RotateCcw size={14} />
              Reset layout
            </button>

          </div>

          <ServiceGraph
            key={graphVersion}
            services={services}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />

          <div className="flex flex-wrap gap-4 border-t border-outline px-5 py-4 text-[11px] text-muted">

            {[
              ['bg-healthy', 'Operational'],
              ['bg-critical', 'Unavailable'],
              ['bg-muted', 'Unknown'],
              ['bg-warning', 'Stale'],
              ['bg-brand', 'Selected dependency'],
            ].map(([color, label]) => (
              <div
                key={label}
                className="flex items-center gap-2"
              >
                <span
                  className={`h-2 w-2 rounded-full ${color}`}
                />
                {label}
              </div>
            ))}

          </div>

        </article>

        <ServiceInspector
          selectedId={selectedId}
          services={services}
          onSelect={setSelectedId}
        />

      </section>

      <footer className="border-t border-outline py-4 text-[11px] leading-relaxed text-muted">
        Graph connections represent configured architecture.
        Live dependency discovery and failure propagation
        analysis will be integrated separately.
      </footer>

    </div>
  )
}
