
import { Radar, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import EmptyState from '../ui/EmptyState'

export default function AnomalyFeed() {
  return (
    <section className="panel overflow-hidden">

      <div className="flex flex-wrap items-center justify-between gap-3 p-5">

        <div>
          <h2 className="section-title">
            Recent anomaly activity
          </h2>

          <p className="mt-1 text-[12px] text-muted">
            Infrastructure anomaly observations
          </p>
        </div>

        <Link
          to="/anomalies"
          className="inline-flex items-center gap-2 text-[12px] text-secondary hover:text-brand"
        >
          View anomalies
          <ArrowUpRight size={15} />
        </Link>

      </div>

      <EmptyState
        icon={Radar}
        title="Awaiting detector"
        description="Detected anomalies and investigation details will appear here once the anomaly engine is connected."
      />

    </section>
  )
}
