export default function MetricCard({
  label,
  value,
  unit,
  description,
  icon: Icon,
}) {
  return (
    <article className="panel p-5 transition-colors hover:border-[#414852]">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[12px] font-medium text-secondary">
          {label}
        </p>

        <Icon
          size={17}
          strokeWidth={1.6}
          className="text-muted"
        />
      </div>

      <div className="mt-5 flex items-baseline gap-2">
        <span className="metric-value">{value}</span>

        {unit && (
          <span className="font-mono text-[11px] text-muted">
            {unit}
          </span>
        )}
      </div>

      <p className="mt-3 text-[11px] text-muted">
        {description}
      </p>
    </article>
  )
}