import { Radio, FlaskConical } from 'lucide-react'
import { SERVICES } from '../../constants/services'
import { TIME_RANGES } from '../../utils/demoTelemetry'

export default function TelemetryFilters({
  service,
  onServiceChange,
  range,
  onRangeChange,
  demo,
  onDemoChange,
}) {
  return (
    <section className="panel flex flex-wrap items-end justify-between gap-4 p-4">

      <div className="flex flex-wrap items-end gap-4">

        <label className="flex min-w-0 flex-col gap-2">
          <span className="technical-label">
            Target service
          </span>

          <select
            value={service}
            onChange={(e) => onServiceChange(e.target.value)}
            className="min-h-11 max-w-full rounded-sm border border-outline bg-canvas px-3 text-[12px] text-primary"
          >
            <option value="all">All services</option>

            {SERVICES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-2">
          <span className="technical-label">
            Observation window
          </span>

          <select
            value={range}
            onChange={(e) => onRangeChange(Number(e.target.value))}
            className="min-h-11 rounded-sm border border-outline bg-canvas px-3 text-[12px] text-primary"
          >
            {TIME_RANGES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

      </div>

      <div
        role="group"
        aria-label="Telemetry data source"
        className="flex flex-wrap gap-2"
      >
        <button
          aria-pressed={!demo}
          onClick={() => onDemoChange(false)}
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
          aria-pressed={demo}
          onClick={() => onDemoChange(true)}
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

    </section>
  )
}
