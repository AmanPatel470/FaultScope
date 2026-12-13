import { GitFork } from 'lucide-react'

const COLORS = {
  failed: '#EF233C',
  affected: '#F5B942',
  unaffected: '#969DAA',
}

const LABELS = {
  failed: 'Failed',
  affected: 'At risk',
  unaffected: 'Not reached',
}

export default function ImpactGraph({
  nodes,
  dependencies,
  onSelect,
}) {
  const width = 900
  const height = 440

  const nodeWidth = 220
  const nodeHeight = 78

  const positions = [
    { x: 450, y: 65 },
    { x: 150, y: 220 },
    { x: 450, y: 220 },
    { x: 150, y: 375 },
    { x: 450, y: 375 },
    { x: 750, y: 375 },
  ]

  const orderedNodes = [...nodes].sort(
    (a, b) => Number(a.port) - Number(b.port)
  )

  const graphNodes = orderedNodes.map((node, index) => ({
    ...node,
    ...positions[index],
  }))

  const nodeMap = new Map(
    graphNodes.map((node) => [node.id, node])
  )

  return (
    <section className="panel min-w-0 overflow-hidden">

      <header className="flex items-center justify-between gap-3 border-b border-outline p-5">
        <div>
          <h2 className="section-title">
            Failure propagation graph
          </h2>

          <p className="mt-1 text-[12px] text-muted">
            Reverse dependency analysis
          </p>
        </div>

        <GitFork size={20} className="text-muted" />
      </header>

      <div className="dot-grid bg-canvas p-3 sm:p-5">

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="block h-auto w-full"
          aria-label="Service failure impact graph"
        >

          <defs>
            <marker
              id="impact-arrow"
              markerWidth="7"
              markerHeight="7"
              refX="6"
              refY="3"
              orient="auto"
            >
              <path
                d="M0 0 L6 3 L0 6 Z"
                fill="#969DAA"
              />
            </marker>
          </defs>

          {dependencies.map((edge, index) => {
            const source = nodeMap.get(edge.source)
            const target = nodeMap.get(edge.target)

            if (!source || !target) {
              return null
            }

            const startY = source.y + nodeHeight / 2
            const endY = target.y - nodeHeight / 2
            const middleY = (startY + endY) / 2

            const impacted =
              source.status !== 'unaffected' &&
              target.status !== 'unaffected'

            return (
              <path
                key={`${edge.source}-${edge.target}-${index}`}
                d={`
                  M ${source.x} ${startY}
                  V ${middleY}
                  H ${target.x}
                  V ${endY - 3}
                `}
                fill="none"
                stroke={impacted ? '#F5B942' : '#555B67'}
                strokeWidth={impacted ? 2.5 : 1.5}
                markerEnd="url(#impact-arrow)"
              />
            )
          })}

          {graphNodes.map((node) => (
            <g
              key={node.id}
              role="button"
              tabIndex={0}
              aria-label={`Simulate failure of ${node.name}`}
              onClick={() => onSelect(node.id)}
              onKeyDown={(event) => {
                if (
                  event.key === 'Enter' ||
                  event.key === ' '
                ) {
                  event.preventDefault()
                  onSelect(node.id)
                }
              }}
              className="cursor-pointer"
            >

              <rect
                x={node.x - nodeWidth / 2}
                y={node.y - nodeHeight / 2}
                width={nodeWidth}
                height={nodeHeight}
                rx="4"
                fill={
                  node.status === 'failed'
                    ? '#351923'
                    : '#191B22'
                }
                stroke={COLORS[node.status]}
                strokeWidth={
                  node.status === 'unaffected' ? 1 : 2
                }
              />

              <text
                x={node.x}
                y={node.y - 10}
                textAnchor="middle"
                fontSize="13"
                fill="#DFE5EB"
              >
                {node.name}
              </text>

              <text
                x={node.x}
                y={node.y + 10}
                textAnchor="middle"
                fontSize="11"
                fill={COLORS[node.status]}
              >
                {LABELS[node.status].toUpperCase()}
              </text>

              <text
                x={node.x}
                y={node.y + 26}
                textAnchor="middle"
                fontSize="10"
                fill="#969DAA"
              >
                PORT / {node.port}
              </text>

            </g>
          ))}

        </svg>

      </div>

      <footer className="flex flex-wrap gap-5 border-t border-outline p-4">

        {Object.entries(LABELS).map(([status, label]) => (
          <div
            key={status}
            className="flex items-center gap-2 text-[12px] text-secondary"
          >
            <span
              className="h-2 w-2"
              style={{ backgroundColor: COLORS[status] }}
            />

            {label}
          </div>
        ))}

      </footer>

    </section>
  )
}
