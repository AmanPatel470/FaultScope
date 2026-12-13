import {
  Radar,
  Search,
  ArrowRight,
  X,
} from 'lucide-react'

import { Link } from 'react-router-dom'

import { SEVERITY_STYLES } from '../../utils/demoAnomalies'

export default function AnomalyInspector({
  event,
  onClose,
}) {
  if (!event) {
    return (
      <aside className="panel flex min-h-[240px] flex-col items-center justify-center gap-4 self-start p-5 text-center">

        <Search size={28} className="text-muted" />

        <h2 className="section-title">
          Anomaly inspector
        </h2>

        <p className="text-[12px] leading-relaxed text-muted">
          Select an anomaly event to inspect its
          deviation, severity and investigation details.
        </p>

      </aside>
    )
  }

  const deviation =
    event.expected !== 0
      ? ((event.observed - event.expected) /
          event.expected) * 100
      : null

  const maxValue = Math.max(
    event.observed,
    event.expected,
    1
  )

  return (
    <aside className="panel min-w-0 self-start p-5">

      <div className="flex items-center justify-between gap-2">

        <p className="brand-label">
          Investigation / {event.id}
        </p>

        <button
          onClick={onClose}
          aria-label="Close anomaly inspector"
          className="text-muted hover:text-primary"
        >
          <X size={18} />
        </button>

      </div>

      <div className="mt-5 flex items-center gap-3">
        <Radar size={24} className="shrink-0 text-brand" />

        <h2 className="section-title">
          {event.service}
        </h2>
      </div>

      <span
        className={`mt-4 inline-flex border px-3 py-1 text-[12px] uppercase ${
          SEVERITY_STYLES[event.severity]
        }`}
      >
        {event.severity} severity
      </span>

      <section className="mt-5 border-t border-outline pt-5">

        <p className="technical-label">
          Normalized anomaly score
        </p>

        <div className="metric-value mt-3">
          {event.score.toFixed(2)}
        </div>

        <div className="mt-3 h-2 overflow-hidden bg-elevated">
          <div
            className="h-full bg-brand"
            style={{ width: `${event.score * 100}%` }}
          />
        </div>

        <div className="mt-2 flex justify-between text-[10px] text-muted">
          <span>0 / LOWER</span>
          <span>1 / HIGHER</span>
        </div>

      </section>

      <section className="mt-5 border-t border-outline pt-5">

        <h3 className="section-title">
          Metric deviation
        </h3>

        <p className="mt-2 text-[12px] text-muted">
          {event.metric}
        </p>

        {[
          {
            label: 'Expected baseline',
            value: event.expected,
            color: 'bg-secondary',
          },
          {
            label: 'Observed value',
            value: event.observed,
            color: 'bg-brand',
          },
        ].map((item) => (
          <div key={item.label} className="mt-4">

            <div className="flex flex-wrap justify-between gap-2 text-[12px]">
              <span className="text-muted">
                {item.label}
              </span>

              <span>
                {item.value} {event.unit}
              </span>
            </div>

            <div className="mt-2 h-2 overflow-hidden bg-elevated">
              <div
                className={`h-full ${item.color}`}
                style={{
                  width: `${item.value / maxValue * 100}%`,
                }}
              />
            </div>

          </div>
        ))}

        <p className="mt-4 text-[13px] text-warning">
          {deviation == null
            ? 'Deviation unavailable'
            : `${deviation > 0 ? '+' : ''}${deviation.toFixed(1)}% deviation`}
        </p>

      </section>

      <section className="mt-5 border-t border-outline pt-5">

        <h3 className="section-title">
          Observation
        </h3>

        <p className="mt-3 text-[12px] leading-relaxed text-secondary">
          {event.description}
        </p>

      </section>

      <section className="mt-5 border-t border-outline pt-5">

        <h3 className="section-title">
          Suggested investigation
        </h3>

        <p className="mt-3 text-[12px] leading-relaxed text-muted">
          {event.investigation}
        </p>

      </section>

      <Link
        to="/topology"
        className="mt-5 flex items-center justify-between gap-2 border border-outline p-3 text-[12px] text-secondary hover:border-brand hover:text-brand"
      >
        Explore service topology
        <ArrowRight size={15} />
      </Link>

      <p className="mt-4 text-[11px] leading-relaxed text-warning">
        SIMULATED EVENT / NOT A VERIFIED INCIDENT
      </p>

    </aside>
  )
}
