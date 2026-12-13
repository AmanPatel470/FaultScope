import { useState, useRef } from 'react'

import {
  Radar,
  TriangleAlert,
  Activity,
  Gauge,
  FlaskConical,
  Radio,
} from 'lucide-react'

import MetricCard from '../components/dashboard/MetricCard'

import AnomalyFilters from '../components/anomalies/AnomalyFilters'
import AnomalyTable from '../components/anomalies/AnomalyTable'
import AnomalyInspector from '../components/anomalies/AnomalyInspector'

import { generateDemoAnomalies } from '../utils/demoAnomalies'

export default function Anomalies() {
  const [demo, setDemo] = useState(false)
  const [search, setSearch] = useState('')
  const [service, setService] = useState('all')
  const [severity, setSeverity] = useState('all')
  const [selectedId, setSelectedId] = useState(null)

  const inspectorRef = useRef(null)

  const [demoEvents] = useState(generateDemoAnomalies)

  const events = demo ? demoEvents : []

  const query = search.trim().toLowerCase()

  const filteredEvents = events.filter((event) => {
    const matchesSearch = [
      event.id,
      event.service,
      event.metric,
      event.description,
    ]
      .join(' ')
      .toLowerCase()
      .includes(query)

    const matchesService =
      service === 'all' ||
      event.service.toLowerCase() === service.toLowerCase()

    const matchesSeverity =
      severity === 'all' ||
      event.severity === severity

    return (
      matchesSearch &&
      matchesService &&
      matchesSeverity
    )
  })

  const selectedEvent = filteredEvents.find(
    (event) => event.id === selectedId
  )

  const criticalCount = events.filter(
    (event) => event.severity === 'critical'
  ).length

  const affectedServices = new Set(
    events.map((event) => event.service)
  ).size

  const highestScore = events.length
    ? Math.max(...events.map((event) => event.score))
    : null

  function inspectAnomaly(id) {
    setSelectedId(id)

    requestAnimationFrame(() => {
      const reducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches

      inspectorRef.current?.scrollIntoView({
        behavior: reducedMotion ? 'instant' : 'smooth',
        block: 'start',
      })
    })
  }

  function changeMode(value) {
    setDemo(value)
    setSelectedId(null)
  }

  function resetFilters() {
    setSearch('')
    setService('all')
    setSeverity('all')
    setSelectedId(null)
  }

  return (
    <div className="min-w-0 space-y-4">

      <section>

        <p className="brand-label mb-2">
          Intelligence / 01
        </p>

        <h1 className="page-title">
          Anomaly detection
        </h1>

        <p className="mt-2 text-[13px] leading-relaxed text-secondary">
          Identify abnormal infrastructure behaviour
          and investigate unexpected metric deviations.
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
              : 'Anomaly detector not connected'}
          </h2>

          <p className="mt-1 text-[12px] text-muted">
            {demo
              ? 'All displayed anomaly events and scores are simulated.'
              : 'Live predictions will appear after detection engine integration.'}
          </p>

        </div>

      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

        <MetricCard
          label="Detected anomalies"
          value={demo ? events.length : '—'}
          description={
            demo
              ? 'Simulated event history'
              : 'Awaiting detector'
          }
          icon={Radar}
        />

        <MetricCard
          label="Critical anomalies"
          value={demo ? criticalCount : '—'}
          description="Critical severity events"
          icon={TriangleAlert}
        />

        <MetricCard
          label="Affected services"
          value={demo ? affectedServices : '—'}
          description="Services with detected events"
          icon={Activity}
        />

        <MetricCard
          label="Highest anomaly score"
          value={
            demo && highestScore != null
              ? highestScore.toFixed(2)
              : '—'
          }
          description="Normalized score / 0–1"
          icon={Gauge}
        />

      </section>

      <AnomalyFilters
        search={search}
        onSearchChange={setSearch}
        service={service}
        onServiceChange={setService}
        severity={severity}
        onSeverityChange={setSeverity}
        demo={demo}
        onDemoChange={changeMode}
      />

      {(search || service !== 'all' || severity !== 'all') && (
        <div className="flex items-center justify-between gap-3 px-1 text-[12px]">

          <span className="text-muted">
            Showing {filteredEvents.length} of {events.length} events
          </span>

          <button
            onClick={resetFilters}
            className="text-brand hover:underline"
          >
            Reset filters
          </button>

        </div>
      )}

      <div className="grid min-w-0 gap-4 2xl:grid-cols-[minmax(0,1fr)_320px]">

        <AnomalyTable
          events={filteredEvents}
          selectedId={selectedId}
          onSelect={inspectAnomaly}
          demo={demo}
        />

        <div
          ref={inspectorRef}
          className="min-w-0 self-start scroll-mt-24"
        >
          <AnomalyInspector
            event={selectedEvent}
            onClose={() => setSelectedId(null)}
          />
        </div>

      </div>

      <section className="panel p-5">

        <h2 className="section-title">
          Detection engine
        </h2>

        <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">

          {[
            ['Algorithm', 'Isolation Forest (planned)'],
            ['Learning type', 'Unsupervised'],
            ['Score representation', 'Normalized / 0–1'],
            ['Connection', 'Integration pending'],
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

      </section>

      <footer className="border-t border-outline py-4 text-[11px] text-muted">
        FAULTSCOPE / ANOMALY INTELLIGENCE
        {' / '}
        {demo ? 'SIMULATED DATA' : 'INTEGRATION PENDING'}
      </footer>

    </div>
  )
}
