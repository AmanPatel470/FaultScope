
import { Network, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import EmptyState from '../ui/EmptyState'

export default function TopologyPreview() {
  return (
    <article className="panel overflow-hidden">

      <div className="flex items-center justify-between gap-3 p-5">

        <div>
          <h2 className="section-title">
            Service topology
          </h2>

          <p className="mt-1 text-[12px] text-muted">
            Dependency intelligence
          </p>
        </div>

        <Link
          to="/topology"
          aria-label="Open service topology"
          className="shrink-0 p-2 text-secondary hover:text-brand"
        >
          <ArrowUpRight size={19} />
        </Link>

      </div>

      <EmptyState
        icon={Network}
        title="Topology unavailable"
        description="Service dependencies will appear when the topology engine is connected."
        action={
          <Link
            to="/topology"
            className="inline-flex items-center gap-2 border border-outline px-4 py-2.5 text-[12px] text-secondary hover:border-brand hover:text-brand"
          >
            Explore topology
            <ArrowUpRight size={14} />
          </Link>
        }
      />

    </article>
  )
}
