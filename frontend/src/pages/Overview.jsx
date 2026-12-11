import {
  Activity,
  Layers3,
  Timer,
  Radar,
  Network,
  ArrowUpRight,
  Radio,
  Server,
} from 'lucide-react'

import { Link } from 'react-router-dom'
import MetricCard from '../components/dashboard/MetricCard'

const services = [
  { name: 'API Gateway', port: 3000, role: 'Entry point' },
  { name: 'Auth Service', port: 3001, role: 'Authentication' },
  { name: 'Order Service', port: 3002, role: 'Orchestration' },
  { name: 'Payment Service', port: 3003, role: 'Transactions' },
  { name: 'Inventory Service', port: 3004, role: 'Stock management' },
  { name: 'Notification Service', port: 3005, role: 'Notifications' },
]

export default function Overview() {
  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-brand">
            Operations / 01
          </p>

          <h1 className="page-title">System overview</h1>

          <p className="mt-2 text-[13px] text-secondary">
            Monitor infrastructure health, detect anomalies
            and investigate service failures.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-md border border-outline px-3 py-2">
          <Radio size={14} className="text-muted" />
          <span className="text-[11px] text-secondary">
            Awaiting connection
          </span>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Configured services"
          value="06"
          description="Microservice architecture"
          icon={Layers3}
        />

        <MetricCard
          label="Request throughput"
          value="—"
          unit="req/s"
          description="Awaiting live telemetry"
          icon={Activity}
        />

        <MetricCard
          label="P95 latency"
          value="—"
          unit="ms"
          description="30-second observation window"
          icon={Timer}
        />

        <MetricCard
          label="Active anomalies"
          value="—"
          description="Awaiting detector connection"
          icon={Radar}
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <article className="panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-outline p-5">
            <div>
              <h2 className="section-title">Request throughput</h2>
              <p className="mt-1 text-[11px] text-muted">
                Service request activity
              </p>
            </div>

            <Activity size={17} className="text-muted" />
          </div>

          <div className="relative flex min-h-[280px] items-center justify-center">
            <div className="dot-grid absolute inset-0 opacity-35" />

            <div className="relative text-center">
              <Activity
                size={26}
                strokeWidth={1.2}
                className="mx-auto mb-3 text-muted"
              />

              <p className="text-[13px] text-secondary">
                No telemetry connected
              </p>

              <p className="mt-1 text-[11px] text-muted">
                Live metrics will appear here
              </p>
            </div>
          </div>
        </article>

        <article className="panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-outline p-5">
            <div>
              <h2 className="section-title">Service topology</h2>
              <p className="mt-1 text-[11px] text-muted">
                Dependency intelligence
              </p>
            </div>

            <Link
              to="/topology"
              aria-label="Open topology"
              className="text-muted hover:text-brand"
            >
              <ArrowUpRight size={17} />
            </Link>
          </div>

          <div className="dot-grid flex min-h-[280px] flex-col items-center justify-center gap-3 p-5">
            <Network
              size={40}
              strokeWidth={1}
              className="text-brand"
            />

            <p className="text-[13px] text-secondary">
              Dependency graph
            </p>

            <p className="text-center text-[11px] text-muted">
              Interactive topology will be connected to
              the Blast Radius Engine.
            </p>
          </div>
        </article>
      </section>

      <section className="panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-outline p-5">
          <div>
            <h2 className="section-title">Service registry</h2>

            <p className="mt-1 text-[11px] text-muted">
              Configured infrastructure services
            </p>
          </div>

          <Link
            to="/services"
            className="flex items-center gap-1 text-[12px] text-brand"
          >
            View services
            <ArrowUpRight size={14} />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left">
            <thead className="bg-sidebar text-[11px] text-muted">
              <tr>
                <th className="px-5 py-3 font-medium">Service</th>
                <th className="px-5 py-3 font-medium">Role</th>
                <th className="px-5 py-3 font-medium">Port</th>
                <th className="px-5 py-3 font-medium">Status</th>
              </tr>
            </thead>

            <tbody>
              {services.map((service) => (
                <tr
                  key={service.port}
                  className="border-t border-outline transition-colors hover:bg-elevated/50"
                >
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <Server size={16} className="text-muted" />
                      <span className="text-[13px] font-medium">
                        {service.name}
                      </span>
                    </div>
                  </td>

                  <td className="px-5 py-4 text-[12px] text-secondary">
                    {service.role}
                  </td>

                  <td className="px-5 py-4 font-mono text-[12px] text-secondary">
                    :{service.port}
                  </td>

                  <td className="px-5 py-4">
                    <span className="inline-flex items-center gap-2 text-[11px] text-muted">
                      <span className="h-1.5 w-1.5 rounded-full bg-muted" />
                      Unknown
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <footer className="flex flex-wrap justify-between gap-2 border-t border-outline pt-4 font-mono text-[10px] text-muted">
        <span>FAULTSCOPE — INFRASTRUCTURE INTELLIGENCE</span>
        <span>LOCAL WORKSPACE</span>
      </footer>
    </div>
  )
}