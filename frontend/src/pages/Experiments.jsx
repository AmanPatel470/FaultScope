import { useState } from 'react'

import {
  FlaskConical,
  Activity,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react'

import MetricCard from '../components/dashboard/MetricCard'

import ExperimentConfig from '../components/experiments/ExperimentConfig'
import ExperimentExecution from '../components/experiments/ExperimentExecution'
import ExperimentHistory from '../components/experiments/ExperimentHistory'

import useChaosExperiment from '../hooks/useChaosExperiment'

import { SERVICES } from '../constants/services'

import {
  TOPOLOGY_LAYOUT,
  TOPOLOGY_DEPENDENCIES,
} from '../constants/topology'

import {
  EXPERIMENT_TYPES,
} from '../constants/experiments'

import {
  calculateBlastRadius,
} from '../utils/blastRadius'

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

export default function Experiments() {
  const [config, setConfig] = useState({
    serviceId: defaultService,
    type: 'outage',
    duration: 30,
    intensity: 50,
  })

  const {
    experiment,
    history,
    status,
    isActive,
    remaining,
    progress,
    startExperiment,
    stopExperiment,
    resetExperiment,
    clearHistory,
  } = useChaosExperiment()

  const completed = history.filter(
    (item) => item.status === 'completed'
  ).length

  const highestExposure = history.length
    ? Math.max(
        ...history.map((item) => item.exposure)
      )
    : null

  function updateConfig(key, value) {
    if (isActive) return

    setConfig((current) => ({
      ...current,
      [key]: value,
    }))
  }

  function handleStart() {
    const service = architecture.find(
      (node) => node.id === config.serviceId
    )

    const type = EXPERIMENT_TYPES.find(
      (item) => item.id === config.type
    )

    if (!service || !type || isActive) return

    const impact = calculateBlastRadius(
      architecture,
      TOPOLOGY_DEPENDENCIES,
      service.id
    )

    if (!impact) return

    startExperiment({
      ...config,
      serviceName: service.name,
      typeName: type.name,
      affected: impact.affected.length,
      exposure: impact.exposure,
    })
  }

  return (
    <div className="min-w-0 space-y-4">

      <section>

        <p className="brand-label mb-2">
          Intelligence / 03
        </p>

        <h1 className="page-title">
          Chaos experiments
        </h1>

        <p className="mt-2 text-[13px] leading-relaxed text-secondary">
          Simulate controlled failures and investigate
          infrastructure resilience and recovery.
        </p>

      </section>

      <section className="panel flex items-center gap-4 border-warning/40 p-4">

        <FlaskConical
          size={23}
          className="shrink-0 text-warning"
        />

        <div>

          <h2 className="text-[14px] text-warning">
            Local simulation mode
          </h2>

          <p className="mt-1 text-[12px] leading-relaxed text-muted">
            Experiments execute in the browser.
            No live infrastructure is disrupted.
          </p>

        </div>

      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

        <MetricCard
          label="Total experiments"
          value={history.length + (isActive ? 1 : 0)}
          description="Current browser session"
          icon={FlaskConical}
        />

        <MetricCard
          label="Active experiments"
          value={isActive ? '01' : '00'}
          description={
            isActive
              ? 'Simulation in progress'
              : 'No active simulation'
          }
          icon={Activity}
        />

        <MetricCard
          label="Completed experiments"
          value={completed}
          description="Completed simulation lifecycle"
          icon={CheckCircle2}
        />

        <MetricCard
          label="Maximum exposure"
          value={highestExposure ?? '—'}
          unit="%"
          description="Recorded dependency exposure"
          icon={ShieldAlert}
        />

      </section>

      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">

        <ExperimentConfig
          services={architecture}
          config={config}
          onChange={updateConfig}
          onStart={handleStart}
          disabled={isActive}
        />

        <ExperimentExecution
          experiment={experiment}
          status={status}
          remaining={remaining}
          progress={progress}
          onStop={stopExperiment}
          onReset={resetExperiment}
        />

      </div>

      <ExperimentHistory
        history={history}
        onClear={clearHistory}
        disabled={isActive}
      />

      <section className="panel p-5">

        <h2 className="section-title">
          Experiment methodology
        </h2>

        <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">

          {[
            ['Execution', 'Client-side simulation'],
            ['Impact analysis', 'Reverse BFS'],
            ['Recovery window', '5 seconds / simulated'],
            ['Backend integration', 'Pending'],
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
          Dependency exposure represents potential
          reachability in the configured architecture.
          Simulated recovery does not establish actual
          infrastructure resilience. Experiment history
          is retained only while this page remains mounted.
        </p>

      </section>

      <footer className="border-t border-outline py-4 text-[11px] text-muted">
        FAULTSCOPE / CHAOS ENGINEERING
        {' / '}
        LOCAL SIMULATION
      </footer>

    </div>
  )
}
