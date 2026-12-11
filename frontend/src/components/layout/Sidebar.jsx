import { NavLink } from 'react-router-dom'
import { X, Terminal, ChevronsUpDown } from 'lucide-react'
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
        className={`
          fixed inset-y-0 left-0 z-50 flex w-[248px]
          flex-col border-r border-outline bg-sidebar
          transition-transform duration-200
          lg:sticky lg:top-0 lg:h-dvh lg:shrink-0
          lg:translate-x-0
          ${open ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        <div className="flex h-[76px] items-center justify-between px-5">
          <Logo />

          <button
            onClick={onClose}
            aria-label="Close sidebar"
            className="text-muted lg:hidden"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-3 pb-5">
          <div className="flex items-center gap-3 rounded-panel border border-outline bg-surface p-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-elevated">
              <Terminal size={15} className="text-brand" />
            </div>

            <div className="flex-1">
              <p className="text-[12px] font-medium">FaultScope</p>
              <p className="text-[11px] text-muted">
                Local workspace
              </p>
            </div>

            <ChevronsUpDown size={14} className="text-muted" />
          </div>
        </div>

        <nav
          aria-label="Main navigation"
          className="flex-1 overflow-y-auto px-3"
        >
          {navigation.map((group) => (
            <div key={group.label} className="mb-7">
              <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.13em] text-muted">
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
                      relative flex items-center gap-3
                      rounded-md px-3 py-2.5 text-[13px]
                      font-medium transition-colors
                      ${
                        isActive
                          ? 'bg-brand/8 text-brand'
                          : 'text-secondary hover:bg-elevated hover:text-primary'
                      }
                    `}
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <span className="absolute left-0 h-5 w-[2px] rounded-full bg-brand" />
                        )}

                        <Icon size={17} strokeWidth={1.7} />
                        {label}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-outline p-4">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-muted" />
            <span className="text-[11px] text-secondary">
              Local environment
            </span>
          </div>

          <p className="mt-2 font-mono text-[10px] text-muted">
            FAULTSCOPE / PHASE 06
          </p>
        </div>
      </aside>
    </>
  )
}