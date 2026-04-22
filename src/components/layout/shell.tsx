import { Sidebar } from './sidebar'
import { MobileNav } from './mobile-nav'

interface ShellProps {
  children: React.ReactNode
  title?: string
  actions?: React.ReactNode
}

export function Shell({ children, title, actions }: ShellProps) {
  return (
    <div className="min-h-screen bg-gray-50">
      <Sidebar />
      <div className="md:pl-60">
        {(title || actions) && (
          <header className="sticky top-0 z-20 bg-white border-b border-gray-200 px-4 md:px-6 py-3">
            <div className="flex items-center justify-between">
              <h1 className="text-lg font-semibold text-gray-900">{title}</h1>
              {actions && <div className="flex items-center gap-2">{actions}</div>}
            </div>
          </header>
        )}
        <main className="p-4 md:p-6 main-content">{children}</main>
      </div>
      <MobileNav />
    </div>
  )
}
