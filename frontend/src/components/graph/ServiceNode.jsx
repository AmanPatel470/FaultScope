import { memo } from 'react'
import { Handle, Position } from '@xyflow/react'
import { Server, Network } from 'lucide-react'
import StatusIndicator from '../ui/StatusIndicator'

const ServiceNode = memo(function ServiceNode({
  data,
  selected,
}) {
  const Icon = data.port === 3000 ? Network : Server

  return (
    <div
      className={`
        w-[240px] rounded-sm border bg-surface
        transition-colors duration-150
        ${
          selected
            ? 'border-brand'
            : 'border-outline hover:border-secondary'
        }
      `}
    >
      <Handle
        type="target"
        position={Position.Top}
        isConnectable={false}
        className="h-2! w-2! border-outline! bg-muted!"
      />

      <div className="flex items-center gap-3 p-3">

        <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-outline bg-elevated">
          <Icon
            size={18}
            strokeWidth={1.5}
            className={
              selected ? 'text-brand' : 'text-secondary'
            }
          />
        </div>

        <div className="min-w-0">
          <p className="break-words text-[12px] leading-relaxed text-primary">
            {data.name}
          </p>

          <p className="mt-1 font-mono text-[11px] text-muted">
            PORT / {data.port}
          </p>
        </div>

      </div>

      <div className="flex items-center justify-between gap-2 border-t border-outline px-3 py-2.5">

        <StatusIndicator status={data.status} />

        <span className="font-mono text-[11px] text-muted">
          {data.latencyMs == null
            ? '—'
            : data.latencyMs.toFixed(1)}
          {' ms'}
        </span>

      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        isConnectable={false}
        className="!h-2 !w-2 !border-outline !bg-muted"
      />
    </div>
  )
})

export default ServiceNode
