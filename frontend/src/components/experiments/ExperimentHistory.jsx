import {
  History,
  Trash2,
} from 'lucide-react'

export default function ExperimentHistory({
  history,
  onClear,
  disabled,
}) {
  return (
    <section className="panel min-w-0 overflow-hidden">

      <header className="flex flex-wrap items-center justify-between gap-3 p-5">

        <div>

          <h2 className="section-title">
            Experiment history
          </h2>

          <p className="mt-1 text-[12px] text-muted">
            {history.length} recorded simulations
          </p>

        </div>

        <button
          disabled={disabled || !history.length}
          onClick={onClear}
          className="flex items-center gap-2 border border-outline px-3 py-2 text-[12px] text-muted hover:border-critical hover:text-critical"
        >

          <Trash2 size={15} />

          Clear history

        </button>

      </header>

      {!history.length ? (

        <div className="flex min-h-[220px] flex-col items-center justify-center border-t border-outline p-5 text-center">

          <History
            size={28}
            className="mb-4 text-muted"
          />

          <h3 className="section-title">
            No experiments recorded
          </h3>

          <p className="mt-2 text-[12px] text-muted">
            Completed simulations will appear here.
          </p>

        </div>

      ) : (

        <div className="overflow-x-auto">

          <table className="w-full min-w-[800px] text-left text-[12px]">

            <thead className="border-y border-outline bg-canvas text-muted">

              <tr>

                {[
                  'Experiment',
                  'Target',
                  'Failure type',
                  'Configured duration',
                  'Exposure',
                  'Result',
                  'Executed',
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

              {history.map((item) => (
                <tr
                  key={item.id}
                  className="border-b border-outline last:border-b-0 hover:bg-elevated"
                >

                  <td className="px-4 py-4 text-muted">
                    {item.id}
                  </td>

                  <td className="px-4 py-4">
                    {item.serviceName}
                  </td>

                  <td className="px-4 py-4 text-secondary">
                    {item.typeName}
                  </td>

                  <td className="px-4 py-4">
                    {item.duration}s
                  </td>

                  <td className="px-4 py-4 text-warning">
                    {item.exposure}%
                  </td>

                  <td className="px-4 py-4">

                    <span className={`border px-2 py-1 uppercase ${
                      item.status === 'completed'
                        ? 'border-healthy/30 bg-healthy/10 text-healthy'
                        : 'border-outline bg-elevated text-secondary'
                    }`}>

                      {item.status}

                    </span>

                  </td>

                  <td className="px-4 py-4 text-muted">
                    {new Date(item.startedAt).toLocaleTimeString()}
                  </td>

                </tr>
              ))}

            </tbody>

          </table>

        </div>

      )}

      <footer className="border-t border-outline p-4 text-[11px] text-muted">
        EXPERIMENT SOURCE / LOCAL SIMULATION SESSION
      </footer>

    </section>
  )
}
