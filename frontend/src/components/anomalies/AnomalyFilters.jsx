import { Search, Radio, FlaskConical } from 'lucide-react'

import { SERVICES } from '../../constants/services'
import { SEVERITIES } from '../../utils/demoAnomalies'

export default function AnomalyFilters({
  search,
  onSearchChange,
  service,
  onServiceChange,
  severity,
  onSeverityChange,
  demo,
  onDemoChange,
}) {
  const inputClass =
    'min-h-11 rounded-sm border border-outline bg-canvas px-3 text-[12px] text-primary'

  return (
    <section className="panel space-y-4 p-4">

      <div className="flex flex-wrap items-center gap-3">

        <div className="relative min-w-0 flex-1 basis-56">
          <Search
            size={17}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
          />

          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search anomalies..."
            aria-label="Search anomalies"
            className={`${inputClass} w-full pl-10`}
          />
        </div>

        <div
          role="group"
          aria-label="Anomaly data source"
          className="flex gap-2"
        >
          <button
            onClick={() => onDemoChange(false)}
            aria-pressed={!demo}
            className={`flex min-h-11 items-center gap-2 border px-3 text-[12px] ${
              !demo
                ? 'border-brand bg-brand/10 text-brand'
                : 'border-outline text-muted'
            }`}
          >
            <Radio size={15} />
            Live
          </button>

          <button
            onClick={() => onDemoChange(true)}
            aria-pressed={demo}
            className={`flex min-h-11 items-center gap-2 border px-3 text-[12px] ${
              demo
                ? 'border-warning bg-warning/10 text-warning'
                : 'border-outline text-muted'
            }`}
          >
            <FlaskConical size={15} />
            Demo
          </button>
        </div>

      </div>

      <div className="flex flex-wrap gap-4">

        <label className="flex min-w-0 flex-col gap-2">
          <span className="technical-label">Service</span>

          <select
            value={service}
            onChange={(e) => onServiceChange(e.target.value)}
            className={`${inputClass} max-w-full`}
          >
            <option value="all">All services</option>

            {SERVICES.map((item) => (
              <option key={item.id} value={item.name}>
                {item.name}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-2">
          <span className="technical-label">Severity</span>

          <select
            value={severity}
            onChange={(e) => onSeverityChange(e.target.value)}
            className={inputClass}
          >
            <option value="all">All severities</option>

            {SEVERITIES.map((item) => (
              <option key={item} value={item}>
                {item.toUpperCase()}
              </option>
            ))}
          </select>
        </label>

      </div>

    </section>
  )
}
