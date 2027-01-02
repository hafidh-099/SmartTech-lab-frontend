import { useState } from 'react'
import { Menu } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useAuthStore } from '@/stores/auth.store'
import { ThemeToggle } from './theme-toggle'
import { UserMenu } from './user-menu'

export function Topbar() {
  const user = useAuthStore((state) => state.user)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const controlCenterLinks = [
    ['Overview', '/control-center'],
    ['Schools', '/control-center/schools'],
    ['Deans', '/control-center/deans'],
    ['Users', '/control-center/users'],
    ['Subscriptions', '/control-center/subscriptions'],
    ['Audit Logs', '/control-center/audit-logs'],
    ['Profile', '/control-center/profile'],
  ]

  return (
    <header className="flex h-16 items-center justify-between border-b border-border bg-card px-4 md:px-6">
      <div className="flex items-center gap-2">
        {user?.role === 'super_admin' && (
          <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open Control Center navigation">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72">
              <SheetHeader><SheetTitle>Control Center</SheetTitle></SheetHeader>
              <nav className="mt-6 space-y-1">
                {controlCenterLinks.map(([label, path]) => (
                  <NavLink
                    key={path}
                    to={path}
                    end={path === '/control-center'}
                    onClick={() => setDrawerOpen(false)}
                    className={({ isActive }) => cn(
                      'block rounded-md px-3 py-2 text-sm transition-colors',
                      isActive ? 'bg-primary-soft text-primary-soft-foreground' : 'text-muted-foreground hover:bg-accent',
                    )}
                  >
                    {label}
                  </NavLink>
                ))}
              </nav>
            </SheetContent>
          </Sheet>
        )}
        <div>
          <p className="text-sm text-muted-foreground">Welcome back</p>
          <p className="font-medium">{user?.fullName ?? '—'}</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <ThemeToggle />
        <UserMenu />
      </div>
    </header>
  )
}
