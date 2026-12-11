import { Server } from 'lucide-react'
import StatusIndicator from '../ui/StatusIndicator'

export default function ServiceTable({
  services,
  stale = false,
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[650px] text-left">
        <thead className="bg-sidebar text-[11px] text-muted">
          <tr>
            {['Service', 'Role', 'Port', 'Health latency', 'Status'].map(
              (heading) => (
                <th
                  key={heading}
                  scope="col"
                  className="px-5 py-3 font-medium"
                >
                  {heading}
                </th>
              )
            )}
          </tr>
        </thead>

        <tbody>
          {services.map((service) => (
            <tr
              key={service.id}
              className="border-t border-outline transition-colors hover:bg-elevated/50"
            >
              <td className="px-5 py-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-outline bg-elevated">
                    <Server size={15} className="text-secondary" />
                  </div>

                  <div>
                    <p className="text-[13px] font-medium">
                      {service.name}
                    </p>

                    <p className="mt-0.5 font-mono text-[10px] text-muted">
                      {service.id}
                    </p>
                  </div>
                </div>
              </td>

              <td className="px-5 py-4 text-[12px] text-secondary">
                {service.role}
              </td>

              <td className="px-5 py-4 font-mono text-[12px] text-secondary">
                :{service.port}
              </td>

              <td className="px-5 py-4 font-mono text-[12px] text-secondary">
                {service.latencyMs != null
                  ? `${service.latencyMs.toFixed(1)} ms`
                  : '—'}
              </td>

              <td className="px-5 py-4">
                <StatusIndicator
                  status={stale ? 'stale' : service.status}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}