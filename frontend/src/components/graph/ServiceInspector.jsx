import {
  Server,
  ArrowRight,
  MousePointer2,
} from 'lucide-react'

import StatusIndicator from '../ui/StatusIndicator'

import {
  TOPOLOGY_LAYOUT,
  TOPOLOGY_DEPENDENCIES,
} from '../../constants/topology'

export default function ServiceInspector({
  selectedId,
  services,
  onSelect,
}) {
  const layout = TOPOLOGY_LAYOUT.find(
    (item) => item.id === selectedId
  )

  function getService(id) {
    const item = TOPOLOGY_LAYOUT.find(
      (entry) => entry.id === id
    )

    return services.find(
      (service) => Number(service.port) === item?.port
    )
  }

  if (!layout) {
    return (
      <aside className="panel flex min-h-[220px] flex-col items-center justify-center gap-3 self-start p-5 text-center">
        <MousePointer2
          size={28}
          className="text-muted"
        />

        <h2 className="section-title">
          Service inspector
        </h2>

        <p className="text-[12px] leading-relaxed text-muted">
          Select a node to inspect its health and dependencies.
        </p>
      </aside>
    )
  }

  const service = getService(selectedId)

  const incoming = TOPOLOGY_DEPENDENCIES.filter(
    (edge) => edge.target === selectedId
  )

  const outgoing = TOPOLOGY_DEPENDENCIES.filter(
    (edge) => edge.source === selectedId
  )

  const groups = [
    {
      title: 'Incoming dependencies',
      ids: incoming.map((edge) => edge.source),
    },
    {
      title: 'Outgoing dependencies',
      ids: outgoing.map((edge) => edge.target),
    },
  ]

  return (
    <aside className="panel min-w-0 self-start p-5">

      <p className="brand-label mb-4">
        Service inspector
      </p>

      <div className="flex items-center gap-3">
        <Server
          size={24}
          className="shrink-0 text-brand"
        />

        <h2 className="section-title break-words">
          {service?.name ?? selectedId}
        </h2>
      </div>

      <dl className="mt-5 space-y-4 text-[12px]">

        <div className="flex justify-between gap-3">
          <dt className="text-muted">Port</dt>
          <dd>{layout.port}</dd>
        </div>

        <div className="flex justify-between gap-3">
          <dt className="text-muted">Health</dt>

          <dd>
            <StatusIndicator
              status={service?.status ?? 'unknown'}
            />
          </dd>
        </div>

        <div className="flex justify-between gap-3">
          <dt className="text-muted">Health latency</dt>

          <dd>
            {service?.latencyMs == null
              ? '—'
              : service.latencyMs.toFixed(1)}
            {' ms'}
          </dd>
        </div>

      </dl>

      {groups.map((group) => (
        <section
          key={group.title}
          className="mt-5 border-t border-outline pt-5"
        >
          <h3 className="mb-3 text-[12px] uppercase text-secondary">
            {group.title} / {group.ids.length}
          </h3>

          {group.ids.length === 0 ? (
            <p className="text-[12px] text-muted">
              No configured dependencies
            </p>
          ) : (
            <div className="space-y-2">
              {group.ids.map((id) => (
                <button
                  key={id}
                  onClick={() => onSelect(id)}
                  className="flex w-full items-center justify-between gap-2 border border-outline p-3 text-left text-[12px] text-secondary hover:border-brand hover:text-brand"
                >
                  <span className="min-w-0 truncate">
                    {getService(id)?.name ?? id}
                  </span>

                  <ArrowRight
                    size={14}
                    className="shrink-0"
                  />
                </button>
              ))}
            </div>
          )}
        </section>
      ))}

      <p className="mt-5 text-[11px] leading-relaxed text-muted">
        Dependencies are based on the configured architecture preview.
      </p>

    </aside>
  )
}
