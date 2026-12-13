import { useMemo, useState } from 'react'

import {
  GitFork,
  TriangleAlert,
  Layers3,
  ShieldAlert,
  FlaskConical,
  RotateCcw,
} from 'lucide-react'

import MetricCard from '../components/dashboard/MetricCard'
import ImpactGraph from '../components/blast-radius/ImpactGraph'
import ImpactTable from '../components/blast-radius/ImpactTable'

import { SERVICES } from '../constants/services'

import {
  TOPOLOGY_LAYOUT,
  TOPOLOGY_DEPENDENCIES,
} from '../constants/topology'

import { calculateBlastRadius } from '../utils/blastRadius'

const architecture = TOPOLOGY_LAYOUT.map((node) => ({
  ...node,
  name:
    SERVICES.find(
      (service) =>
        Number(service.port) === Number(node.port)
    )?.name ?? node.name ?? node.id,
}))

const defaultService =
  architecture.find(
    (node) => Number(node.port) === 3003
  )?.id ?? architecture[0]?.id ?? ''

export default function BlastRadius() {
  const [failedId, setFailedId] = useState(defaultService)

  const result = useMemo(
    () =>
      calculateBlastRadius(
        architecture,
        TOPOLOGY_DEPENDENCIES,
        failedId
      ),
    [failedId]
  )

  if (!result) {
    return (
      <section className="panel p-6">
        Dependency architecture unavailable.
      </section>
    )
  }

  const failedService = result.nodes.find(
    (node) => node.id === failedId
  )

  return (
    <div className="min-w-0 space-y-4">

      <section>

        <p className="brand-label mb-2">
          Intelligence / 02
        </p>

        <h1 className="page-title">
          Blast radius analyzer
        </h1>

        <p className="mt-2 text-[13px] leading-relaxed text-secondary">
          Predict potential cascading failures and
          evaluate service dependency exposure.
        </p>

      </section>

      <section className="panel flex items-center gap-4 border-warning/40 p-4">

        <FlaskConical
          size={23}
          className="shrink-0 text-warning"
        />

        <div>

          <h2 className="text-[14px] text-warning">
            Architecture simulation
          </h2>

          <p className="mt-1 text-[12px] text-muted">
            Impact is calculated from configured dependencies.
            No actual infrastructure failures are triggered.
          </p>

        </div>

      </section>

      <section className="panel flex flex-wrap items-end justify-between gap-4 p-4">

        <label className="flex min-w-0 flex-col gap-2">

          <span className="technical-label">
            Simulate service failure
          </span>

          <select
            value={failedId}
            onChange={(event) =>
              setFailedId(event.target.value)
            }
            className="min-h-11 max-w-full border border-outline bg-canvas px-3 text-[13px] text-primary"
          >
            {architecture.map((node) => (
              <option key={node.id} value={node.id}>
                {node.name}
              </option>
            ))}
          </select>

        </label>

        <button
          onClick={() => setFailedId(defaultService)}
          className="flex min-h-11 items-center gap-2 border border-outline px-4 text-[12px] text-secondary hover:border-brand hover:text-brand"
        >
          <RotateCcw size={15} />
          Reset simulation
        </button>

      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

        <MetricCard
          label="Failed service"
          value="01"
          description={failedService?.name}
          icon={TriangleAlert}
        />

        <MetricCard
          label="Potentially affected"
          value={result.affected.length}
          description={`${result.direct.length} direct / ${result.indirect.length} indirect`}
          icon={GitFork}
        />

        <MetricCard
          label="Services not reached"
          value={result.unaffected.length}
          description="Outside modeled failure path"
          icon={Layers3}
        />

        <MetricCard
          label="Total exposure"
          value={result.exposure}
          unit="%"
          description="Failure origin and dependents"
          icon={ShieldAlert}
        />

      </section>

      <div className="grid min-w-0 gap-4 2xl:grid-cols-[minmax(0,1fr)_300px]">

        <ImpactGraph
          nodes={result.nodes}
          dependencies={TOPOLOGY_DEPENDENCIES}
          onSelect={setFailedId}
        />

        <aside className="panel min-w-0 self-start p-5">

          <p className="brand-label">
            Impact assessment
          </p>

          <h2 className="section-title mt-4">
            {failedService?.name}
          </h2>

          <p className="mt-2 text-[12px] text-critical">
            SIMULATED FAILURE ORIGIN
          </p>

          <section className="mt-5 border-t border-outline pt-5">

            <p className="technical-label">
              Infrastructure exposure
            </p>

            <div className="metric-value mt-3">
              {result.exposure}%
            </div>

            <div className="mt-4 h-2 overflow-hidden bg-elevated">
              <div
                className="h-full bg-brand transition-all duration-300"
                style={{
                  width: `${result.exposure}%`,
                }}
              />
            </div>

          </section>

          <dl className="mt-5 space-y-4 border-t border-outline pt-5 text-[12px]">

            <div className="flex justify-between gap-3">
              <dt className="text-muted">
                Direct dependents
              </dt>
              <dd>{result.direct.length}</dd>
            </div>

            <div className="flex justify-between gap-3">
              <dt className="text-muted">
                Indirect dependents
              </dt>
              <dd>{result.indirect.length}</dd>
            </div>

            <div className="flex justify-between gap-3">
              <dt className="text-muted">
                Maximum depth
              </dt>
              <dd>{result.maxDepth}</dd>
            </div>

          </dl>

          <section className="mt-5 border-t border-outline pt-5">

            <h3 className="section-title">
              Potential impact
            </h3>

            {result.affected.length === 0 ? (
              <p className="mt-3 text-[12px] leading-relaxed text-muted">
                No dependent services were reached
                in the configured architecture.
              </p>
            ) : (
              <div className="mt-3 space-y-3">

                {result.affected.map((node) => (
                  <div
                    key={node.id}
                    className="border-l-2 border-warning pl-3"
                  >
                    <p className="text-[12px] text-secondary">
                      {node.name}
                    </p>

                    <p className="mt-1 text-[11px] text-muted">
                      Dependency distance / {node.distance}
                    </p>
                  </div>
                ))}

              </div>
            )}

          </section>

        </aside>

      </div>

      <ImpactTable results={result.nodes} />

      <section className="panel p-5">

        <h2 className="section-title">
          Analysis methodology
        </h2>

        <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">

          {[
            ['Algorithm', 'Reverse BFS'],
            ['Complexity', 'O(V + E)'],
            ['Architecture', 'Configured dependency graph'],
            ['Execution', 'Client-side simulation'],
          ].map(([label, value]) => (
            <div key={label}>

              <p className="technical-label">
                {label}
              </p>

              <p className="mt-2 text-[13px] text-primary">
                {value}
              </p>

            </div>
          ))}

        </div>

        <p className="mt-5 border-t border-outline pt-4 text-[12px] leading-relaxed text-muted">
          Dependency reachability indicates potential exposure,
          not guaranteed service failure. Retries, fallbacks,
          circuit breakers and redundant infrastructure may
          reduce the actual impact.
        </p>

      </section>

      <footer className="border-t border-outline py-4 text-[11px] text-muted">
        FAULTSCOPE / BLAST RADIUS INTELLIGENCE
        {' / '}
        LOCAL ARCHITECTURE SIMULATION
      </footer>

    </div>
  )
}
