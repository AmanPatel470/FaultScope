
import { NavLink } from 'react-router-dom'
import { X, Terminal, ArrowUpRight } from 'lucide-react'
import Logo from '../ui/Logo'
import { navigation } from '../../constants/navigation'

export default function Sidebar({ open, onClose }) {
  return (
    <>
      {open && (
        <button
          aria-label="Close navigation"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/70 lg:hidden"
        />
      )}

      <aside
        id="main-sidebar"
        className={`
          fixed inset-y-0 left-0 z-50
          flex w-[248px] max-w-[85vw] flex-col
          border-r border-outline bg-sidebar
          transition-transform duration-200 ease-out
          lg:sticky lg:top-0 lg:h-svh lg:shrink-0
          lg:translate-x-0
          ${open ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        {/* Brand */}
        <div className="flex min-h-[88px] items-center justify-between gap-2 px-4">
          <Logo />

          <button
            onClick={onClose}
            aria-label="Close sidebar"
            className="shrink-0 p-2 text-muted hover:text-primary lg:hidden"
          >
            <X size={18} />
          </button>
        </div>

        {/* Workspace */}
        <div className="mx-4 mb-7 flex items-center gap-2 border-b border-outline pb-4">
          <Terminal
            size={15}
            className="shrink-0 text-brand"
            aria-hidden="true"
          />

          <span className="text-[12px] tracking-wide text-secondary">
            LOCAL WORKSPACE
          </span>
        </div>

        {/* Navigation */}
        <nav
          aria-label="Main navigation"
          className="flex-1 overflow-y-auto px-3"
        >
          {navigation.map((group, index) => (
            <div key={group.label} className="mb-8">
              <p className="mb-3 px-3 font-mono text-[11px] uppercase tracking-widest text-muted">
                {String(index + 1).padStart(2, '0')}
                {' / '}
                {group.label}
              </p>

              <div className="space-y-1">
                {group.items.map(({ label, path, icon: Icon }) => (
                  <NavLink
                    key={path}
                    to={path}
                    end={path === '/'}
                    onClick={onClose}
                    className={({ isActive }) => `
                      group relative flex min-h-[44px]
                      items-center gap-3 rounded-sm
                      px-3 py-2.5 text-[13px]
                      transition-colors duration-150
                      ${
                        isActive
                          ? 'bg-brand/10 text-brand'
                          : 'text-secondary hover:bg-elevated hover:text-primary'
                      }
                    `}
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <span
                            aria-hidden="true"
                            className="absolute inset-y-2 left-0 w-[2px] bg-brand"
                          />
                        )}

                        <Icon
                          size={17}
                          strokeWidth={1.6}
                          className="shrink-0"
                          aria-hidden="true"
                        />

                        <span className="flex-1">
                          {label}
                        </span>

                        {isActive && (
                          <ArrowUpRight
                            size={12}
                            aria-hidden="true"
                          />
                        )}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Environment information */}
        <div className="border-t border-outline px-4 py-5">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 bg-muted"
            />

            <span className="text-[11px] text-secondary">
              LOCAL ENVIRONMENT
            </span>
          </div>

          <p className="mt-2 font-mono text-[11px] text-muted">
            FAULTSCOPE / PHASE 06
          </p>
        </div>
      </aside>
    </>
  )
}
