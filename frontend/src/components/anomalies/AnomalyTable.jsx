import { ArrowUpRight, Radar } from 'lucide-react'

import { SEVERITY_STYLES } from '../../utils/demoAnomalies'

export default function AnomalyTable({
  events,
  selectedId,
  onSelect,
  demo,
}) {
  return (
    <section className="panel min-w-0 overflow-hidden">

      <header className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h2 className="section-title">
            Anomaly event log
          </h2>

          <p className="mt-1 text-[12px] text-muted">
            {events.length} matching observations
          </p>
        </div>

        <Radar size={20} className="text-muted" />
      </header>

      {events.length === 0 ? (
        <div className="flex min-h-[280px] flex-col items-center justify-center gap-4 border-t border-outline p-6 text-center">

          <Radar size={30} className="text-muted" />

          <h3 className="section-title">
            {demo
              ? 'No matching anomalies'
              : 'Awaiting detector connection'}
          </h3>

          <p className="max-w-sm text-[12px] leading-relaxed text-muted">
            {demo
              ? 'Change the search term or selected filters.'
              : 'Anomaly events will appear when the detection engine is connected.'}
          </p>

        </div>
      ) : (
        <div className="overflow-x-auto">

          <table className="w-full min-w-[680px] text-left text-[12px]">

            <thead className="border-y border-outline bg-canvas text-muted">
              <tr>
                {[
                  'Event',
                  'Service / Metric',
                  'Severity',
                  'Score',
                  'Detected',
                  'Inspect',
                ].map((label) => (
                  <th
                    key={label}
                    scope="col"
                    className="px-4 py-3 font-normal"
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {events.map((event) => (
                <tr
                  key={event.id}
                  className={`border-b border-outline last:border-b-0 ${
                    selectedId === event.id
                      ? 'bg-brand/5'
                      : 'hover:bg-elevated'
                  }`}
                >

                  <td className="px-4 py-4 text-muted">
                    {event.id}
                  </td>

                  <td className="px-4 py-4">
                    <p className="text-primary">
                      {event.service}
                    </p>

                    <p className="mt-1 text-[11px] text-muted">
                      {event.metric}
                    </p>
                  </td>

                  <td className="px-4 py-4">
                    <span
                      className={`inline-flex border px-2 py-1 text-[11px] uppercase ${
                        SEVERITY_STYLES[event.severity]
                      }`}
                    >
                      {event.severity}
                    </span>
                  </td>

                  <td className="px-4 py-4">
                    <span className="font-mono">
                      {event.score.toFixed(2)}
                    </span>
                  </td>

                  <td className="whitespace-nowrap px-4 py-4 text-muted">
                    {new Date(event.timestamp).toLocaleTimeString()}
                  </td>

                  <td className="px-4 py-4">
                    <button
                      onClick={() => onSelect(event.id)}
                      aria-label={`Inspect anomaly ${event.id}`}
                      aria-pressed={selectedId === event.id}
                      className="flex h-8 w-8 items-center justify-center border border-outline text-secondary hover:border-brand hover:text-brand"
                    >
                      <ArrowUpRight size={16} />
                    </button>
                  </td>

                </tr>
              ))}
            </tbody>

          </table>

        </div>
      )}

      <footer className="border-t border-outline px-5 py-3 text-[11px] text-muted">
        {demo
          ? 'EVENT SOURCE / SIMULATED'
          : 'EVENT SOURCE / NOT CONNECTED'}
      </footer>

    </section>
  )
}
