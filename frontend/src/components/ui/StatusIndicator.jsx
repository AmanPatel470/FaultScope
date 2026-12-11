const statusConfig = {
  up: {
    label: 'Operational',
    color: 'text-healthy',
    dot: 'bg-healthy',
    background: 'bg-healthy/8',
  },

  down: {
    label: 'Unavailable',
    color: 'text-critical',
    dot: 'bg-critical',
    background: 'bg-critical/8',
  },

  unknown: {
    label: 'Unknown',
    color: 'text-muted',
    dot: 'bg-muted',
    background: 'bg-elevated',
  },

  stale: {
    label: 'Stale',
    color: 'text-warning',
    dot: 'bg-warning',
    background: 'bg-warning/8',
  },
}

export default function StatusIndicator({ status }) {
  const config = statusConfig[status] ?? statusConfig.unknown

  return (
    <span
      className={`
        inline-flex items-center gap-2 rounded
        px-2.5 py-1 text-[11px] font-medium
        ${config.color} ${config.background}
      `}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />

      {config.label}
    </span>
  )
}