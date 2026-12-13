
import {
  Radio,
  WifiOff,
  CircleAlert,
  CheckCircle2,
} from 'lucide-react'

export default function SystemStatus({
  data,
  isPending,
  isError,
  dataUpdatedAt,
}) {
  let label = 'Awaiting connection'
  let description = 'Waiting for infrastructure observations.'
  let color = 'text-muted'
  let Icon = Radio

  if (isError) {
    label = 'Gateway offline'

    description = data
      ? 'Showing last known observations.'
      : 'Connect the backend to begin live monitoring.'

    color = 'text-critical'
    Icon = WifiOff

  } else if (isPending) {
    label = 'Establishing connection'
    description = 'Checking infrastructure availability.'

  } else if (data) {
    if (
      data.partial ||
      data.unhealthy > 0 ||
      data.unknown > 0
    ) {
      label = 'Infrastructure requires attention'
      description = 'Some service health checks require investigation.'
      color = 'text-warning'
      Icon = CircleAlert

    } else {
      label = 'All systems operational'
      description = 'Registered services are responding.'
      color = 'text-healthy'
      Icon = CheckCircle2
    }
  }

  return (
    <section
      role="status"
      className="panel flex flex-wrap items-center justify-between gap-4 px-5 py-4"
    >
      <div className="flex min-w-0 items-center gap-4">

        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center border border-outline bg-elevated ${color}`}
        >
          <Icon size={22} strokeWidth={1.5} />
        </div>

        <div>
          <p className={`text-[14px] uppercase ${color}`}>
            {label}
          </p>

          <p className="mt-1 text-[12px] text-secondary">
            {description}
          </p>
        </div>

      </div>

      <div className="font-mono text-[11px] text-muted">

        <p>LAST OBSERVATION</p>

        <p className="mt-1 text-primary">
          {dataUpdatedAt
            ? new Date(dataUpdatedAt).toLocaleTimeString()
            : 'NOT AVAILABLE'}
        </p>

      </div>
    </section>
  )
}
