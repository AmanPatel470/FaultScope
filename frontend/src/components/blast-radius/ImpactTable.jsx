const STATUS_STYLES = {
  failed: 'border-critical/30 bg-critical/10 text-critical',
  affected: 'border-warning/30 bg-warning/10 text-warning',
  unaffected: 'border-outline bg-elevated text-muted',
}

const STATUS_LABELS = {
  failed: 'Failed',
  affected: 'At risk',
  unaffected: 'Not reached',
}

export default function ImpactTable({ results }) {
  const names = new Map(
    results.map((node) => [node.id, node.name])
  )

  const sorted = [...results].sort(
    (a, b) =>
      (a.distance ?? Infinity) -
      (b.distance ?? Infinity)
  )

  return (
    <section className="panel min-w-0 overflow-hidden">

      <header className="p-5">
        <h2 className="section-title">
          Service impact report
        </h2>

        <p className="mt-1 text-[12px] text-muted">
          Dependency exposure and shortest paths
        </p>
      </header>

      <div className="overflow-x-auto">

        <table className="w-full min-w-[650px] text-left text-[12px]">

          <thead className="border-y border-outline bg-canvas text-muted">
            <tr>
              {[
                'Service',
                'Impact status',
                'Distance',
                'Relationship',
                'Dependency path',
              ].map((label) => (
                <th
                  key={label}
                  scope="col"
                  className="px-4 py-3 font-normal"
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {sorted.map((node) => (
              <tr
                key={node.id}
                className="border-b border-outline last:border-b-0 hover:bg-elevated"
              >

                <td className="px-4 py-4">
                  {node.name}
                </td>

                <td className="px-4 py-4">
                  <span
                    className={`inline-flex border px-2 py-1 text-[11px] uppercase ${
                      STATUS_STYLES[node.status]
                    }`}
                  >
                    {STATUS_LABELS[node.status]}
                  </span>
                </td>

                <td className="px-4 py-4">
                  {node.distance ?? '—'}
                </td>

                <td className="px-4 py-4 text-secondary">
                  {node.distance === 0
                    ? 'Failure origin'
                    : node.distance === 1
                      ? 'Direct dependent'
                      : node.distance > 1
                        ? 'Indirect dependent'
                        : 'No dependency path'}
                </td>

                <td className="px-4 py-4 text-muted">
                  {node.path.length
                    ? node.path
                        .map((id) => names.get(id) ?? id)
                        .join(' → ')
                    : '—'}
                </td>

              </tr>
            ))}
          </tbody>

        </table>

      </div>

      <footer className="border-t border-outline p-4 text-[11px] text-muted">
        ANALYSIS SOURCE / CONFIGURED DEPENDENCY MODEL
      </footer>

    </section>
  )
}
