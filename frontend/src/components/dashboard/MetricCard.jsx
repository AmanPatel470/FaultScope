
export default function MetricCard({
  label,
  value,
  unit,
  description,
  icon: Icon,
}) {
  const unavailable = value === '—' || value == null

  return (
    <article
      className="
        panel group min-w-0 overflow-hidden
        px-4 py-4
        hover:border-brand/40
      "
    >
      <div
        aria-hidden="true"
        className="
          absolute left-0 top-0 h-6 w-[2px]
          bg-brand transition-all duration-200
          group-hover:h-full
        "
      />

      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] uppercase leading-relaxed text-secondary">
          {label}
        </p>

        {Icon && (
          <Icon
            size={18}
            strokeWidth={1.6}
            className="shrink-0 text-muted group-hover:text-brand"
            aria-hidden="true"
          />
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-baseline gap-2">
        <span
          className={`metric-value ${
            unavailable ? 'opacity-60' : ''
          }`}
          aria-label={unavailable ? 'Unavailable' : undefined}
        >
          {value ?? '—'}
        </span>

        {unit && (
          <span className="font-mono text-[12px] text-muted">
            {unit}
          </span>
        )}
      </div>

      <p className="mt-3 text-[12px] leading-relaxed text-muted">
        {description}
      </p>
    </article>
  )
}
