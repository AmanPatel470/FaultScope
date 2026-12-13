
import { Search, RefreshCw, X } from 'lucide-react'

const filters = [
  { label: 'All services', value: 'all' },
  { label: 'Operational', value: 'up' },
  { label: 'Unavailable', value: 'down' },
  { label: 'Unknown', value: 'unknown' },
  { label: 'Stale', value: 'stale' },
]

export default function ServiceFilters({
  search,
  onSearchChange,
  status,
  onStatusChange,
  onRefresh,
  isFetching,
  counts,
}) {
  return (
    <div className="space-y-4">

      <div className="flex flex-wrap items-center gap-3">

        {/* Search */}

        <div className="relative min-w-0 flex-1 basis-64">

          <Search
            size={17}
            aria-hidden="true"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
          />

          <input
            type="search"
            value={search}
            onChange={(event) =>
              onSearchChange(event.target.value)
            }
            placeholder="Search services..."
            aria-label="Search services"
            className="
              min-h-11 w-full rounded-sm
              border border-outline bg-surface
              py-3 pl-10 pr-10 text-[13px]
              text-primary placeholder:text-muted
              focus:border-brand
            "
          />

          {search && (
            <button
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-primary"
            >
              <X size={16} />
            </button>
          )}

        </div>

        {/* Refresh */}

        <button
          onClick={onRefresh}
          disabled={isFetching}
          className="
            inline-flex min-h-11 items-center
            justify-center gap-2 rounded-sm
            border border-outline bg-surface
            px-4 text-[12px] text-secondary
            hover:border-brand hover:text-brand
          "
        >
          <RefreshCw
            size={16}
            className={isFetching ? 'animate-spin' : ''}
            aria-hidden="true"
          />

          {isFetching ? 'Refreshing' : 'Refresh'}
        </button>

      </div>

      {/* Status filters */}

      <div
        role="group"
        aria-label="Filter services by health status"
        className="flex flex-wrap gap-2"
      >

        {filters.map((filter) => (
          <button
            key={filter.value}
            onClick={() => onStatusChange(filter.value)}
            aria-pressed={status === filter.value}
            className={`
              inline-flex min-h-10 items-center
              gap-2 rounded-sm border px-3
              py-2 text-[12px]
              ${
                status === filter.value
                  ? 'border-brand/50 bg-brand/10 text-brand'
                  : 'border-outline bg-surface text-secondary hover:border-secondary'
              }
            `}
          >
            {filter.label}

            <span className="opacity-70">
              {counts[filter.value] ?? 0}
            </span>
          </button>
        ))}

      </div>

    </div>
  )
}
