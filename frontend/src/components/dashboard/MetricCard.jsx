
export default function MetricCard({
  label,
  value,
  unit,
  description,
  icon: Icon,
}) {
  return (
    <article
      className="
        panel group min-w-0 overflow-hidden p-5
        hover:border-brand/50
      "
    >
      <div
        aria-hidden="true"
        className="
          absolute left-0 top-0 h-8 w-[2px]
          bg-brand transition-all duration-200
          group-hover:h-full
        "
      />

      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] uppercase tracking-wide text-secondary">
          {label}
        </p>

        {Icon && (
          <Icon
            size={19}
            strokeWidth={1.5}
            className="shrink-0 text-muted transition-colors group-hover:text-brand"
            aria-hidden="true"
          />
        )}
      </div>

      <div className="mt-6 flex flex-wrap items-baseline gap-2">
        <span className="metric-value">
          {value}
        </span>

        {unit && (
          <span className="font-mono text-[12px] text-muted">
            {unit}
          </span>
        )}
      </div>

      <div className="mt-4 border-t border-outline pt-3">
        <p className="text-[12px] leading-relaxed text-muted">
          {description}
        </p>
      </div>
    </article>
  )
}
