
export default function Logo({ collapsed = false }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-brand">
        <svg
          viewBox="0 0 32 32"
          className="h-7 w-7"
          fill="none"
          stroke="#111217"
          strokeWidth="2"
          strokeLinecap="square"
          strokeLinejoin="miter"
          aria-hidden="true"
        >
          <path d="M11 4H4v7M21 4h7v7M4 21v7h7M28 21v7h-7" />
          <path d="M6 16h5l3-7 4 14 3-7h5" />
        </svg>
      </div>

      {!collapsed && (
        <div className="min-w-0">
          <div className="whitespace-nowrap font-mono text-[21px] leading-none tracking-tight">
            FAULT
            <span className="text-brand">SCOPE</span>
          </div>

          <div className="mt-1.5 font-mono text-[10px] leading-relaxed tracking-wide text-muted">
            DETECT / ANALYZE
          </div>
        </div>
      )}
    </div>
  )
}
