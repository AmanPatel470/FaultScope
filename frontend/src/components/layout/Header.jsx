import { Menu, ChevronRight, GitFork } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { navigation } from '../../constants/navigation'

export default function Header({ onMenuClick }) {
  const { pathname } = useLocation()

  const currentPage = navigation
    .flatMap((group) => group.items)
    .find((item) => item.path === pathname)

  return (
    <header className="sticky top-0 z-30 flex h-[60px] items-center justify-between border-b border-outline bg-canvas/95 px-4 backdrop-blur-md sm:px-6">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          aria-label="Open navigation"
          className="text-secondary lg:hidden"
        >
          <Menu size={21} />
        </button>

        <div className="flex items-center gap-2 text-[12px]">
          <span className="hidden text-muted sm:inline">
            Workspace
          </span>

          <ChevronRight
            size={13}
            className="hidden text-muted sm:block"
          />

          <span className="font-medium text-primary">
            {currentPage?.label ?? 'Not found'}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <span className="hidden rounded border border-outline px-2 py-1 font-mono text-[10px] text-muted sm:inline">
          LOCAL
        </span>

        <a
          href="https://github.com/AmanPatel470/FaultScope"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="FaultScope GitHub repository"
          className="text-muted transition-colors hover:text-primary"
        >
          <GitFork size={18} />
        </a>
      </div>
    </header>
  )
}
