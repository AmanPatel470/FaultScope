import { Construction } from 'lucide-react'

export default function Placeholder({ title, description }) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">{title}</h1>

        <p className="mt-2 text-[13px] text-secondary">
          {description}
        </p>
      </div>

      <div className="panel dot-grid flex min-h-[420px] flex-col items-center justify-center p-6 text-center">
        <Construction
          size={36}
          strokeWidth={1.2}
          className="mb-4 text-brand"
        />

        <h2 className="section-title">Module under development</h2>

        <p className="mt-2 max-w-sm text-[13px] text-muted">
          This module will be connected to FaultScope's
          existing infrastructure in an upcoming milestone.
        </p>
      </div>
    </div>
  )
}