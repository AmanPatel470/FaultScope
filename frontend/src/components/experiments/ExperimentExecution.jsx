import {
  Activity,
  Square,
  RotateCcw,
  Clock,
  CheckCircle2,
  FlaskConical,
} from 'lucide-react'

const STATUS_COLORS = {
  idle: 'text-muted',
  running: 'text-critical',
  recovering: 'text-warning',
  completed: 'text-healthy',
  stopped: 'text-secondary',
}

export default function ExperimentExecution({
  experiment,
  status,
  remaining,
  progress,
  onStop,
  onReset,
}) {
  return (
    <section className="panel min-w-0 self-start">

      <header className="flex items-center justify-between gap-3 border-b border-outline p-5">

        <div>

          <h2 className="section-title">
            Experiment execution
          </h2>

          <p className="mt-1 text-[12px] text-muted">
            Simulation lifecycle monitoring
          </p>

        </div>

        <Activity
          size={20}
          className="text-muted"
        />

      </header>

      {!experiment ? (

        <div className="flex min-h-[340px] flex-col items-center justify-center p-6 text-center">

          <div className="mb-5 border border-outline bg-elevated p-4">

            <FlaskConical
              size={30}
              className="text-muted"
            />

          </div>

          <h3 className="section-title">
            Awaiting experiment
          </h3>

          <p className="mt-3 max-w-xs text-[12px] leading-relaxed text-muted">
            Configure a target service and failure
            condition to begin a resilience simulation.
          </p>

        </div>

      ) : (

        <div className="space-y-5 p-5">

          <div className="flex flex-wrap items-center justify-between gap-3">

            <span className="technical-label">
              {experiment.id}
            </span>

            <span
              role="status"
              className={`border border-outline px-3 py-1 text-[12px] uppercase ${
                STATUS_COLORS[status]
              }`}
            >
              {status}
            </span>

          </div>

          <div className="border-y border-outline py-5">

            <p className="technical-label">
              Target / {experiment.serviceName}
            </p>

            <h3 className="section-title mt-3">
              {experiment.typeName}
            </h3>

            <div className="mt-5 flex items-center gap-3">

              <Clock
                size={22}
                className="text-muted"
              />

              <span className="metric-value">
                {String(remaining).padStart(2, '0')}
              </span>

              <span className="text-muted">
                SEC
              </span>

            </div>

            <div className="mt-4 flex justify-between gap-3 text-[11px] text-muted">

              <span>
                Injection progress
              </span>

              <span>{progress}%</span>

            </div>

            <div
              role="progressbar"
              aria-label="Injection progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              className="mt-2 h-2 overflow-hidden bg-elevated"
            >

              <div
                className={`h-full transition-all duration-300 ${
                  status === 'completed'
                    ? 'bg-healthy'
                    : status === 'recovering'
                      ? 'bg-warning'
                      : status === 'stopped'
                        ? 'bg-muted'
                        : 'bg-brand'
                }`}
                style={{
                  width: `${progress}%`,
                }}
              />

            </div>

          </div>

          <div className="grid grid-cols-2 gap-4">

            <div>

              <p className="technical-label">
                Potential dependents
              </p>

              <p className="metric-value mt-2">
                {experiment.affected}
              </p>

            </div>

            <div>

              <p className="technical-label">
                Modeled exposure
              </p>

              <p className="metric-value mt-2">
                {experiment.exposure}%
              </p>

            </div>

          </div>

          <section className="border-t border-outline pt-5">

            <h3 className="section-title">
              Execution timeline
            </h3>

            <div className="mt-4 space-y-4">

              {experiment.timeline.map((event, index) => (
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
                      {new Date(event.time).toLocaleTimeString()}
                    </p>

                  </div>

                </div>
              ))}

            </div>

          </section>

          {status === 'running' && (

            <button
              onClick={onStop}
              className="flex min-h-11 w-full items-center justify-center gap-2 border border-critical text-critical hover:bg-critical/10"
            >

              <Square size={15} />

              Stop experiment

            </button>

          )}

          {status === 'recovering' && (

            <div className="border border-warning/30 bg-warning/5 p-3 text-center text-[12px] text-warning">
              Simulated recovery in progress
            </div>

          )}

          {(status === 'completed' ||
            status === 'stopped') && (

            <button
              onClick={onReset}
              className="flex min-h-11 w-full items-center justify-center gap-2 border border-outline text-secondary hover:border-brand hover:text-brand"
            >

              <RotateCcw size={15} />

              New experiment

            </button>

          )}

        </div>

      )}

    </section>
  )
}
