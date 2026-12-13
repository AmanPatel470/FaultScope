import {
  FlaskConical,
  Play,
  TriangleAlert,
} from 'lucide-react'

import {
  EXPERIMENT_TYPES,
  EXPERIMENT_DURATIONS,
} from '../../constants/experiments'

export default function ExperimentConfig({
  services,
  config,
  onChange,
  onStart,
  disabled,
}) {
  const selectedType = EXPERIMENT_TYPES.find(
    (type) => type.id === config.type
  )

  const inputClass =
    'min-h-11 w-full border border-outline bg-canvas px-3 text-[13px] text-primary disabled:opacity-50'

  return (
    <section className="panel min-w-0 self-start">

      <header className="flex items-center justify-between gap-3 border-b border-outline p-5">

        <div>
          <h2 className="section-title">
            Experiment configuration
          </h2>

          <p className="mt-1 text-[12px] text-muted">
            Define controlled failure conditions
          </p>
        </div>

        <FlaskConical
          size={20}
          className="shrink-0 text-muted"
        />

      </header>

      <div className="space-y-5 p-5">

        <label className="block">

          <span className="technical-label mb-2 block">
            Target service
          </span>

          <select
            value={config.serviceId}
            disabled={disabled}
            onChange={(event) =>
              onChange('serviceId', event.target.value)
            }
            className={inputClass}
          >
            {services.map((service) => (
              <option
                key={service.id}
                value={service.id}
              >
                {service.name}
              </option>
            ))}
          </select>

        </label>

        <fieldset disabled={disabled}>

          <legend className="technical-label mb-3">
            Failure type
          </legend>

          <div className="space-y-2">

            {EXPERIMENT_TYPES.map((type) => (
              <label
                key={type.id}
                className={`flex cursor-pointer items-start gap-3 border p-3 ${
                  config.type === type.id
                    ? 'border-brand bg-brand/5'
                    : 'border-outline bg-canvas'
                }`}
              >

                <input
                  type="radio"
                  name="experiment-type"
                  value={type.id}
                  checked={config.type === type.id}
                  onChange={() =>
                    onChange('type', type.id)
                  }
                  className="mt-1 accent-brand"
                />

                <div>

                  <p className="text-[13px]">
                    {type.name}
                  </p>

                  <p className="mt-1 text-[11px] leading-relaxed text-muted">
                    {type.description}
                  </p>

                </div>

              </label>
            ))}

          </div>

        </fieldset>

        <fieldset disabled={disabled}>

          <legend className="technical-label mb-3">
            Injection duration
          </legend>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">

            {EXPERIMENT_DURATIONS.map((duration) => (
              <button
                key={duration}
                type="button"
                aria-pressed={
                  config.duration === duration
                }
                onClick={() =>
                  onChange('duration', duration)
                }
                className={`min-h-10 border text-[12px] ${
                  config.duration === duration
                    ? 'border-brand bg-brand/10 text-brand'
                    : 'border-outline text-secondary hover:bg-elevated'
                }`}
              >
                {duration}s
              </button>
            ))}

          </div>

        </fieldset>

        {config.type !== 'outage' && (
          <label className="block">

            <div className="mb-3 flex justify-between gap-3">

              <span className="technical-label">
                Injection intensity
              </span>

              <span className="text-brand">
                {config.type === 'latency'
                  ? `${config.intensity * 20} ms`
                  : `${config.intensity}%`}
              </span>

            </div>

            <input
              type="range"
              min="10"
              max="100"
              step="10"
              value={config.intensity}
              disabled={disabled}
              onChange={(event) =>
                onChange(
                  'intensity',
                  Number(event.target.value)
                )
              }
              className="w-full accent-brand"
            />

          </label>
        )}

        <div className="flex items-start gap-3 border border-warning/30 bg-warning/5 p-3">

          <TriangleAlert
            size={17}
            className="shrink-0 text-warning"
          />

          <p className="text-[11px] leading-relaxed text-muted">
            {selectedType?.description}
            {' '}
            This experiment does not modify live services.
          </p>

        </div>

        <button
          type="button"
          disabled={disabled || !config.serviceId}
          onClick={onStart}
          className="flex min-h-11 w-full items-center justify-center gap-2 bg-brand px-4 text-[13px] text-white hover:opacity-90"
        >

          <Play size={16} />

          Start simulation

        </button>

      </div>

    </section>
  )
}
