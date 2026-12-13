
import { Activity } from 'lucide-react'

export default function EmptyState({
  icon: Icon = Activity,
  title = 'No data available',
  description = 'Waiting for observations.',
  action,
}) {
  return (
    <div className="relative flex min-h-[190px] flex-col items-center justify-center overflow-hidden p-6 text-center">

      <div
        aria-hidden="true"
        className="dot-grid pointer-events-none absolute inset-0 opacity-30"
      />

      <div className="relative flex max-w-sm flex-col items-center">

        <div className="mb-3 flex h-12 w-12      items-center justify-center rounded-sm border border-outline bg-elevated">
          <Icon
            size={26}
            strokeWidth={1.3}
            className="text-muted"
            aria-hidden="true"
          />
        </div>

        <h3 className="text-[15px] uppercase tracking-wide text-primary">
          {title}
        </h3>

        <p className="mt-3 text-[12px] leading-relaxed text-muted">
          {description}
        </p>

        {action && (
          <div className="mt-5">
            {action}
          </div>
        )}

      </div>
    </div>
  )
}
