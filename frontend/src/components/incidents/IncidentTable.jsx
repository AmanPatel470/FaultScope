import {
  ArrowUpRight,
  TriangleAlert,
} from 'lucide-react'

const SEVERITY_STYLES = {
  critical: 'border-critical/30 bg-critical/10 text-critical',
  high: 'border-warning/30 bg-warning/10 text-warning',
  medium: 'border-info/30 bg-info/10 text-info',
  low: 'border-outline bg-elevated text-secondary',
}

const STATUS_STYLES = {
  open: 'text-critical',
  investigating: 'text-warning',
  resolved: 'text-healthy',
}

export default function IncidentTable({
  incidents,
  selectedId,
  onSelect,
  demo,
}) {
  return (
    <section className="panel min-w-0 overflow-hidden self-start">

      <header className="flex items-center justify-between gap-3 p-5">

        <div>

          <h2 className="section-title">
            Incident registry
          </h2>

          <p className="mt-1 text-[12px] text-muted">
            {incidents.length} matching incidents
          </p>

        </div>

        <TriangleAlert
          size={20}
          className="text-muted"
        />

      </header>

      {!incidents.length ? (

        <div className="flex min-h-[300px] flex-col items-center justify-center border-t border-outline p-6 text-center">

          <TriangleAlert
            size={30}
            className="mb-4 text-muted"
          />

          <h3 className="section-title">
            {demo
              ? 'No matching incidents'
              : 'Incident data unavailable'}
          </h3>

          <p className="mt-3 max-w-sm text-[12px] leading-relaxed text-muted">
            {demo
              ? 'Adjust your search or filters.'
              : 'Enable demo mode to explore simulated incident investigations.'}
          </p>

        </div>

      ) : (

        <div className="overflow-x-auto">

          <table className="w-full min-w-[720px] text-left text-[12px]">

            <thead className="border-y border-outline bg-canvas text-muted">

              <tr>

                {[
                  'Incident',
                  'Service / Description',
                  'Severity',
                  'Status',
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

              {incidents.map((incident) => (
                <tr
                  key={incident.id}
                  className={`border-b border-outline last:border-b-0 ${
                    selectedId === incident.id
                      ? 'bg-brand/5'
                      : 'hover:bg-elevated'
                  }`}
                >

                  <td className="px-4 py-5 text-muted">
                    {incident.id}
                  </td>

                  <td className="px-4 py-5">

                    <p className="text-primary">
                      {incident.title}
                    </p>

                    <p className="mt-1 text-muted">
                      {incident.service}
                    </p>

                  </td>

                  <td className="px-4 py-5">

                    <span className={`border px-2 py-1 uppercase ${
                      SEVERITY_STYLES[incident.severity]
                    }`}>
                      {incident.severity}
                    </span>

                  </td>

                  <td className="px-4 py-5">

                    <span className={`uppercase ${
                      STATUS_STYLES[incident.status]
                    }`}>
                      {incident.status}
                    </span>

                  </td>

                  <td className="whitespace-nowrap px-4 py-5 text-muted">
                    {new Date(
                      incident.detectedAt
                    ).toLocaleTimeString()}
                  </td>

                  <td className="px-4 py-5">

                    <button
                      type="button"
                      aria-label={`Inspect ${incident.id}`}
                      aria-pressed={selectedId === incident.id}
                      onClick={() => onSelect(incident.id)}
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

      <footer className="border-t border-outline p-4 text-[11px] text-muted">
        INCIDENT SOURCE / {demo ? 'SIMULATED' : 'NOT CONNECTED'}
      </footer>

    </section>
  )
}
