import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from 'recharts'

import { Activity } from 'lucide-react'

export default function MetricChart({
  title,
  description,
  data,
  series,
  unit,
  demo,
}) {
  return (
    <article className="panel min-w-0 overflow-hidden">

      <div className="flex items-start justify-between gap-3 p-5">
        <div>
          <h2 className="section-title">{title}</h2>

          <p className="mt-1 text-[12px] text-muted">
            {description}
          </p>
        </div>

        <Activity size={19} className="shrink-0 text-muted" />
      </div>

      {demo ? (
        <div className="px-2 pb-4 sm:px-4">

          <ResponsiveContainer width="100%" height={280}>
            <LineChart
              data={data}
              margin={{ top: 10, right: 15, bottom: 10, left: 0 }}
            >
              <CartesianGrid
                stroke="#30333D"
                strokeDasharray="3 5"
                vertical={false}
              />

              <XAxis
                dataKey="time"
                tick={{ fill: '#969DAA', fontSize: 10 }}
                axisLine={{ stroke: '#30333D' }}
                tickLine={false}
                minTickGap={35}
              />

              <YAxis
                tick={{ fill: '#969DAA', fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                width={45}
                domain={[0, 'auto']}
                unit={unit}
              />

              <Tooltip
                labelFormatter={(_, payload) =>
                  payload?.[0]?.payload?.timestamp
                    ? new Date(
                        payload[0].payload.timestamp
                      ).toLocaleString()
                    : ''
                }
                contentStyle={{
                  background: '#191B22',
                  border: '1px solid #30333D',
                  borderRadius: 4,
                  fontSize: 12,
                }}
                labelStyle={{ color: '#DFE5EB' }}
                formatter={(value, name) => [
                  `${value}${unit}`,
                  name,
                ]}
              />

              <Legend
                wrapperStyle={{ fontSize: 11 }}
              />

              {series.map((item) => (
                <Line
                  key={item.key}
                  type="linear"
                  dataKey={item.key}
                  name={item.label}
                  stroke={item.color}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                  isAnimationActive={false}
                />
              ))}

            </LineChart>
          </ResponsiveContainer>

        </div>
      ) : (
        <div className="flex min-h-[280px] flex-col items-center justify-center gap-4 px-6 text-center">

          <div className="flex h-12 w-12 items-center justify-center border border-outline bg-elevated">
            <Activity size={24} className="text-muted" />
          </div>

          <h3 className="text-[14px] text-secondary">
            Awaiting telemetry
          </h3>

          <p className="max-w-sm text-[12px] leading-relaxed text-muted">
            Live metrics are not connected.
            Enable demo mode to preview this chart.
          </p>

        </div>
      )}

      <footer className="border-t border-outline px-5 py-3 text-[11px] text-muted">
        {demo
          ? 'DATA SOURCE / SIMULATED'
          : 'DATA SOURCE / NOT CONNECTED'}
      </footer>

    </article>
  )
}
