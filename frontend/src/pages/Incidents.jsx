import { useState, useRef } from 'react'

import {
  TriangleAlert,
  Activity,
  Timer,
  Clock,
  FlaskConical,
  Radio,
} from 'lucide-react'

import MetricCard from '../components/dashboard/MetricCard'

import IncidentFilters from '../components/incidents/IncidentFilters'
import IncidentTable from '../components/incidents/IncidentTable'
import IncidentInspector from '../components/incidents/IncidentInspector'

import {
  generateDemoIncidents,
} from '../utils/demoIncidents'

import {
  calculateIncidentMetrics,
  updateIncidentStatus,
  formatMinutes,
} from '../utils/incidentMetrics'

export default function Incidents() {
  const [demo, setDemo] = useState(false)

  const [demoIncidents, setDemoIncidents] =
    useState(generateDemoIncidents)

  const [search, setSearch] = useState('')
  const [severity, setSeverity] = useState('all')
  const [status, setStatus] = useState('all')
  const [selectedId, setSelectedId] = useState(null)

  const inspectorRef = useRef(null)

  const incidents = demo ? demoIncidents : []

  const metrics = calculateIncidentMetrics(incidents)

  const query = search.trim().toLowerCase()

  const filteredIncidents = incidents.filter((incident) => {
    const matchesSearch = [
      incident.id,
      incident.title,
      incident.service,
      incident.description,
    ]
      .join(' ')
      .toLowerCase()
      .includes(query)

    const matchesSeverity =
      severity === 'all' ||
      incident.severity === severity

    const matchesStatus =
      status === 'all' ||
      incident.status === status

    return (
      matchesSearch &&
      matchesSeverity &&
      matchesStatus
    )
  })

  const selectedIncident = incidents.find(
    (incident) => incident.id === selectedId
  )

  function handleSelect(id) {
    setSelectedId(id)

    requestAnimationFrame(() => {
      inspectorRef.current?.scrollIntoView({
        block: 'nearest',
        behavior: window.matchMedia(
          '(prefers-reduced-motion: reduce)'
        ).matches
          ? 'instant'
          : 'smooth',
      })
    })
  }

  function handleStatusChange(id, nextStatus) {
    if (!demo) return

    const timestamp = Date.now()

    setDemoIncidents((current) =>
      current.map((incident) =>
        incident.id === id
          ? updateIncidentStatus(
              incident,
              nextStatus,
              timestamp
            )
          : incident
      )
    )
  }

  function handleDemoChange(value) {
    setDemo(value)
    setSelectedId(null)
  }

  function resetFilters() {
    setSearch('')
    setSeverity('all')
    setStatus('all')
    setSelectedId(null)
  }

  return (
    <div className="min-w-0 space-y-4">

      <section>

        <p className="brand-label mb-2">
          Intelligence / 04
        </p>

        <h1 className="page-title">
          Incident investigation
        </h1>

        <p className="mt-2 text-[13px] leading-relaxed text-secondary">
          Investigate infrastructure disruptions,
          evaluate dependency exposure and track
          incident resolution.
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
              ? 'Simulated incident environment'
              : 'Incident engine not connected'}

          </h2>

          <p className="mt-1 text-[12px] leading-relaxed text-muted">

            {demo
              ? 'All incident records and investigation results are simulated.'
              : 'Live incidents will appear after backend integration.'}

          </p>

        </div>

      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

        <MetricCard
          label="Active incidents"
          value={demo ? metrics.active : '—'}
          description="Open and investigating"
          icon={Activity}
        />

        <MetricCard
          label="Critical incidents"
          value={demo ? metrics.critical : '—'}
          description="Unresolved critical events"
          icon={TriangleAlert}
        />

        <MetricCard
          label="Mean time to detect"
          value={demo ? formatMinutes(metrics.mttd) : '—'}
          unit="MIN"
          description="MTTD / Average detection delay"
          icon={Timer}
        />

        <MetricCard
          label="Mean time to resolve"
          value={demo ? formatMinutes(metrics.mttr) : '—'}
          unit="MIN"
          description="MTTR / Resolved incidents"
          icon={Clock}
        />

      </section>

      <IncidentFilters
        search={search}
        onSearchChange={setSearch}
        severity={severity}
        onSeverityChange={setSeverity}
        status={status}
        onStatusChange={setStatus}
        demo={demo}
        onDemoChange={handleDemoChange}
        onReset={resetFilters}
      />

      <div className="grid min-w-0 gap-4 2xl:grid-cols-[minmax(0,1fr)_360px]">

        <IncidentTable
          incidents={filteredIncidents}
          selectedId={selectedId}
          onSelect={handleSelect}
          demo={demo}
        />

        <div
          ref={inspectorRef}
          className="min-w-0 scroll-mt-24"
        >

          <IncidentInspector
            incident={selectedIncident}
            onClose={() => setSelectedId(null)}
            onStatusChange={handleStatusChange}
          />

        </div>

      </div>

      <section className="panel p-5">

        <h2 className="section-title">
          Incident intelligence
        </h2>

        <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">

          {[
            ['Incident records', demo ? metrics.total : '—'],
            ['Resolved incidents', demo ? metrics.resolved : '—'],
            ['Correlation', 'Anomaly / Dependency'],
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
          MTTD measures the average time between
          incident onset and detection. MTTR measures
          detection-to-resolution time for resolved incidents.
          Demo records are retained only while this page
          remains mounted.
        </p>

      </section>

      <footer className="border-t border-outline py-4 text-[11px] text-muted">

        FAULTSCOPE / INCIDENT INTELLIGENCE
        {' / '}
        {demo ? 'SIMULATED DATA' : 'INTEGRATION PENDING'}

      </footer>

    </div>
  )
}
