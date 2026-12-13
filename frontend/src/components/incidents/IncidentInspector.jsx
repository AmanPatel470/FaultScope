import {
  MousePointer2,
  X,
  Radar,
  GitFork,
  CheckCircle2,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react'

export default function IncidentInspector({
  incident,
  onClose,
  onStatusChange,
}) {
  if (!incident) {
    return (
      <section className="panel flex min-h-[260px] flex-col items-center justify-center self-start p-6 text-center">

        <MousePointer2
          size={28}
          className="mb-4 text-muted"
        />

        <h2 className="section-title">
          Incident inspector
        </h2>

        <p className="mt-3 text-[12px] leading-relaxed text-muted">
          Select an incident to investigate its
          origin, impact and recovery timeline.
        </p>

      </section>
    )
  }

  const statusColor =
    incident.status === 'resolved'
      ? 'text-healthy'
      : incident.status === 'investigating'
        ? 'text-warning'
        : 'text-critical'

  return (
    <section className="panel min-w-0 self-start">

      <header className="flex items-center justify-between gap-3 border-b border-outline p-5">

        <div>

          <h2 className="section-title">
            Incident inspector
          </h2>

          <p className="mt-1 text-[12px] text-muted">
            {incident.id}
          </p>

        </div>

        <button
          type="button"
          aria-label="Close incident inspector"
          onClick={onClose}
          className="p-2 text-muted hover:text-brand"
        >
          <X size={18} />
        </button>

      </header>

      <div className="space-y-5 p-5">

        <div>

          <p className={`mb-2 text-[12px] uppercase ${statusColor}`}>
            {incident.status}
          </p>

          <h3 className="section-title">
            {incident.title}
          </h3>

          <p className="mt-3 text-[12px] leading-relaxed text-muted">
            {incident.description}
          </p>

        </div>

        <div className="grid grid-cols-2 gap-4 border-y border-outline py-4">

          <div>

            <p className="technical-label">
              Severity
            </p>

            <p className="mt-2 text-[13px] uppercase text-primary">
              {incident.severity}
            </p>

          </div>

          <div>

            <p className="technical-label">
              Failure origin
            </p>

            <p className="mt-2 text-[13px]">
              {incident.service}
            </p>

          </div>

        </div>

        <section>

          <div className="flex items-center gap-2">

            <TriangleAlert
              size={17}
              className="text-warning"
            />

            <h3 className="section-title">
              Suspected root cause
            </h3>

          </div>

          <div className="mt-3 border border-warning/30 bg-warning/5 p-3">

            <p className="text-[12px] leading-relaxed text-secondary">
              {incident.rootCause}
            </p>

            <p className="mt-2 text-[11px] text-warning">
              SIMULATED / NOT VERIFIED
            </p>

          </div>

        </section>

        <section className="border-t border-outline pt-5">

          <div className="flex items-center gap-2">

            <Radar
              size={17}
              className="text-muted"
            />

            <h3 className="section-title">
              Related anomaly
            </h3>

          </div>

          <div className="mt-3 border border-outline bg-canvas p-3">

            <p className="text-[11px] text-muted">
              {incident.anomalyId}
            </p>

            <p className="mt-2 text-[13px]">
              {incident.metric}
            </p>

            <div className="mt-3 flex items-center justify-between gap-2">

              <span className="technical-label">
                Anomaly score
              </span>

              <span className="text-critical">
                {incident.anomalyScore.toFixed(2)}
              </span>

            </div>

          </div>

        </section>

        <section className="border-t border-outline pt-5">

          <div className="flex items-center gap-2">

            <GitFork
              size={17}
              className="text-muted"
            />

            <h3 className="section-title">
              Dependency exposure
            </h3>

          </div>

          <p className="metric-value mt-4">
            {incident.affectedServices.length}
          </p>

          <p className="mt-1 text-[11px] text-muted">
            Potentially exposed services
          </p>

          <div className="mt-4 space-y-2">

            {incident.affectedServices.map((service) => (
              <div
                key={service}
                className="flex flex-wrap items-center justify-between gap-2 border border-outline bg-canvas p-3"
              >

                <span className="text-[12px]">
                  {service}
                </span>

                <span className={`text-[10px] ${
                  service === incident.service
                    ? 'text-critical'
                    : 'text-warning'
                }`}>

                  {service === incident.service
                    ? 'ORIGIN'
                    : 'AT RISK'}

                </span>

              </div>
            ))}

          </div>

        </section>

        <section className="border-t border-outline pt-5">

          <h3 className="section-title">
            Investigation timeline
          </h3>

          <div className="mt-4 space-y-4">

            {incident.timeline.map((event, index) => (
              <div
                key={`${event.time}-${index}`}
                className="flex items-start gap-3"
              >

                <CheckCircle2
                  size={16}
                  className="mt-1 shrink-0 text-healthy"
                />

                <div>

                  <p className="text-[12px] text-secondary">
                    {event.message}
                  </p>

                  <p className="mt-1 text-[11px] text-muted">
                    {new Date(
                      event.time
                    ).toLocaleTimeString()}
                  </p>

                </div>

              </div>
            ))}

          </div>

        </section>

        {incident.status === 'open' && (

          <button
            type="button"
            onClick={() =>
              onStatusChange(
                incident.id,
                'investigating'
              )
            }
            className="flex min-h-11 w-full items-center justify-center gap-2 bg-brand px-3 text-[12px] text-white hover:opacity-90"
          >
            <CheckCircle2 size={16} />
            Acknowledge incident
          </button>

        )}

        {incident.status === 'investigating' && (

          <button
            type="button"
            onClick={() =>
              onStatusChange(
                incident.id,
                'resolved'
              )
            }
            className="flex min-h-11 w-full items-center justify-center gap-2 border border-healthy text-[12px] text-healthy hover:bg-healthy/10"
          >
            <ShieldCheck size={16} />
            Resolve incident
          </button>

        )}

        {incident.status === 'resolved' && (

          <div className="flex items-center justify-center gap-2 border border-healthy/30 bg-healthy/5 p-3 text-[12px] text-healthy">
            <ShieldCheck size={17} />
            Incident resolved
          </div>

        )}

        <p className="text-[11px] leading-relaxed text-muted">
          Operator actions update simulated incident records
          only. They do not modify infrastructure.
        </p>

      </div>

    </section>
  )
}
