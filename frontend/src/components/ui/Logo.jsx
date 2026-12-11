export default function Logo({ collapsed = false }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand">
        <svg
          viewBox="0 0 32 32"
          className="h-6 w-6"
          fill="none"
          stroke="#090b0e"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M11 4H4v7M21 4h7v7M4 21v7h7M28 21v7h-7" />
          <path d="M6 16h5l3-7 4 14 3-7h5" />
        </svg>
      </div>

      {!collapsed && (
        <div>
          <div className="text-[20px] font-semibold leading-none tracking-[-0.06em]">
            faultscope<span className="text-brand">.</span>
          </div>

          <div className="mt-1 text-[9px] font-medium tracking-[0.15em] text-muted">
            INFRASTRUCTURE INTELLIGENCE
          </div>
        </div>
      )}
    </div>
  )
}