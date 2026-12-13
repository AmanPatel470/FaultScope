
import {
  Menu,
  GitFork,
  Terminal,
} from 'lucide-react'

import { useLocation } from 'react-router-dom'
import { navigation } from '../../constants/navigation'

export default function Header({
  onMenuClick,
  menuOpen = false,
}) {
  const { pathname } = useLocation()

  const currentGroup = navigation.find((group) =>
    group.items.some((item) => item.path === pathname)
  )

  const currentPage = currentGroup?.items.find(
    (item) => item.path === pathname
  )

  return (
    <header
      className="
        sticky top-0 z-30 flex min-h-[60px]
        items-center justify-between gap-3
        border-b border-outline bg-canvas
        px-4 sm:px-6
      "
    >
      {/* Navigation breadcrumb */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          onClick={onMenuClick}
          aria-label="Open navigation"
          aria-controls="main-sidebar"
          aria-expanded={menuOpen}
          className="shrink-0 p-2 text-secondary hover:text-primary lg:hidden"
        >
          <Menu size={21} />
        </button>

        <Terminal
          size={15}
          className="hidden shrink-0 text-brand sm:block"
          aria-hidden="true"
        />

        <div className="flex min-w-0 items-center gap-3 font-mono text-[12px]">
          <span className="hidden uppercase text-muted sm:inline">
            {currentGroup?.label ?? 'Workspace'}
          </span>

          <span className="hidden text-muted sm:inline">
            /
          </span>

          <span className="truncate uppercase text-primary">
            {currentPage?.label ?? 'Not found'}
          </span>
        </div>
      </div>

      {/* Environment and repository */}
      <div className="flex shrink-0 items-center gap-4">
        <span className="hidden font-mono text-[11px] tracking-wider text-muted sm:inline">
          [ LOCAL ]
        </span>

        <span
          aria-hidden="true"
          className="hidden h-5 w-px bg-outline sm:block"
        />

        <a
          href="https://github.com/AmanPatel470/FaultScope"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="FaultScope GitHub repository"
          title="View source code"
          className="flex items-center gap-2 p-2 text-secondary hover:text-brand"
        >
          <GitFork size={17} />

          <span className="hidden text-[11px] lg:inline">
            SOURCE
          </span>
        </a>
      </div>
    </header>
  )
}
