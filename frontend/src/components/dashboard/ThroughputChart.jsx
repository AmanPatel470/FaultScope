
import { Activity } from 'lucide-react'

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'

import EmptyState from '../ui/EmptyState'

export default function ThroughputChart({ data = [] }) {
  return (
    <article className="panel min-w-0 overflow-hidden">

      <div className="flex items-center justify-between gap-3 p-5">

        <div>
          <h2 className="section-title">
            Request throughput
          </h2>

          <p className="mt-1 text-[12px] text-muted">
            Infrastructure request activity
          </p>
        </div>

        <Activity size={19} className="text-muted" />

      </div>

      {data.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="Awaiting telemetry"
          description="Request activity will appear when live metrics are connected."
        />
      ) : (
        <div className="h-[260px] min-w-0 px-3 pb-4">

          <ResponsiveContainer width="100%" height="100%">

            <AreaChart data={data}>

              <defs>
                <linearGradient
                  id="throughputGradient"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stopColor="#EF233C"
                    stopOpacity={0.22}
                  />

                  <stop
                    offset="100%"
                    stopColor="#EF233C"
                    stopOpacity={0}
                  />
                </linearGradient>
              </defs>

              <CartesianGrid
                stroke="#30333D"
                strokeDasharray="3 6"
                vertical={false}
              />

              <XAxis
                dataKey="time"
                stroke="#969DAA"
                tick={{ fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />

              <YAxis
                stroke="#969DAA"
                tick={{ fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={45}
              />

              <Tooltip
                contentStyle={{
                  background: '#191B22',
                  border: '1px solid #30333D',
                  borderRadius: '4px',
                  color: '#DFE5EB',
                }}
              />

              <Area
                type="monotone"
                dataKey="requests"
                name="Requests/sec"
                stroke="#EF233C"
                strokeWidth={2}
                fill="url(#throughputGradient)"
                isAnimationActive={false}
              />

            </AreaChart>

          </ResponsiveContainer>

        </div>
      )}

    </article>
  )
}
