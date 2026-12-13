import {
  Search,
  FlaskConical,
  RotateCcw,
} from 'lucide-react'

export default function IncidentFilters({
  search,
  onSearchChange,
  severity,
  onSeverityChange,
  status,
  onStatusChange,
  demo,
  onDemoChange,
  onReset,
}) {
  const inputClass =
    'min-h-11 w-full border border-outline bg-canvas px-3 text-[12px] text-primary'

  return (
    <section className="panel space-y-4 p-4">

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_180px_180px_auto]">

        <label className="block min-w-0">

          <span className="technical-label mb-2 block">
            Search incidents
          </span>

          <div className="relative">

            <Search
              size={16}
              className="absolute left-3 top-3.5 text-muted"
            />

            <input
              value={search}
              onChange={(event) =>
                onSearchChange(event.target.value)
              }
              placeholder="Incident ID, service, title..."
              className={`${inputClass} pl-10`}
            />

          </div>

        </label>

        <label>

          <span className="technical-label mb-2 block">
            Severity
          </span>

          <select
            value={severity}
            onChange={(event) =>
              onSeverityChange(event.target.value)
            }
            className={inputClass}
          >
            <option value="all">All severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

        </label>

        <label>

          <span className="technical-label mb-2 block">
            Status
          </span>

          <select
            value={status}
            onChange={(event) =>
              onStatusChange(event.target.value)
            }
            className={inputClass}
          >
            <option value="all">All statuses</option>
            <option value="open">Open</option>
            <option value="investigating">
              Investigating
            </option>
            <option value="resolved">Resolved</option>
          </select>

        </label>

        <button
          type="button"
          onClick={onReset}
          className="flex min-h-11 items-center justify-center gap-2 self-end border border-outline px-4 text-[12px] text-secondary hover:border-brand hover:text-brand"
        >
          <RotateCcw size={15} />
          Reset
        </button>

      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline pt-4">

        <div className="flex items-center gap-2">

          <FlaskConical
            size={16}
            className={demo ? 'text-warning' : 'text-muted'}
          />

          <span className="text-[12px] text-muted">
            Incident data source
          </span>

        </div>

        <button
          type="button"
          role="switch"
          aria-label="Simulated incident data"
          aria-checked={demo}
          onClick={() => onDemoChange(!demo)}
          className={`flex min-h-9 items-center gap-3 border px-3 text-[12px] ${
            demo
              ? 'border-warning/40 text-warning'
              : 'border-outline text-muted'
          }`}
        >

          Demo mode / {demo ? 'ON' : 'OFF'}

          <span
            className={`flex h-4 w-8 items-center p-0.5 ${
              demo ? 'bg-warning/30' : 'bg-elevated'
            }`}
          >

            <span
              className={`h-3 w-3 transition-transform ${
                demo
                  ? 'translate-x-4 bg-warning'
                  : 'bg-muted'
              }`}
            />

          </span>

        </button>

      </div>

    </section>
  )
}
