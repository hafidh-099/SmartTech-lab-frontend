import { useState } from 'react'
import {
  Beaker,
  CalendarDays,
  CheckCircle2,
  Clock,
  FlaskConical,
  Plus,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { NewBookingForm } from '@/components/bookings/new-booking-form'
import { DashboardError } from '@/components/dashboard/dashboard-error'
import { DashboardSkeleton } from '@/components/dashboard/dashboard-skeleton'
import { EmptyChart } from '@/components/dashboard/empty-chart'
import { SectionCard } from '@/components/dashboard/section-card'
import { StatCard } from '@/components/dashboard/stat-card'
import { PageHeader } from '@/components/shared/page-header'
import { StatusBadge } from '@/components/shared/status-badge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useTeacherDashboard } from '@/hooks/queries/use-dashboard'
import {
  useTeacherDashboardChemicals,
  useTeacherDashboardEquipment,
} from '@/hooks/queries/use-teacher-inventory'
import { formatDate, formatDateTime } from '@/lib/date'

export default function TeacherDashboard() {
  const [newBookingOpen, setNewBookingOpen] = useState(false)
  const { data, isLoading, isError, refetch } = useTeacherDashboard()
  const chemicalsQuery = useTeacherDashboardChemicals()
  const equipmentQuery = useTeacherDashboardEquipment()

  if (isLoading) return <DashboardSkeleton stats={3} sections={1} />
  if (isError || !data) return <DashboardError onRetry={() => void refetch()} />

  return (
    <>
      <div className="space-y-6">
        <PageHeader
          title="My Dashboard"
          description="Your lab booking overview"
          action={
            <Button onClick={() => setNewBookingOpen(true)}>
              <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
              New Booking
            </Button>
          }
        />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Upcoming"
          value={data.upcomingCount}
          icon={CalendarDays}
          description="Approved and scheduled"
        />
        <StatCard
          title="Pending"
          value={data.pendingCount}
          icon={Clock}
          description="Awaiting approval"
        />
        <StatCard
          title="Completed"
          value={data.completedCount}
          icon={CheckCircle2}
          description="All time"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SectionCard
          title="Upcoming Bookings"
          description="Your next approved lab sessions"
        >
          {data.upcoming.length === 0 ? (
            <EmptyChart
              icon={CalendarDays}
              message="No upcoming bookings"
            />
          ) : (
            <div className="space-y-2">
              {data.upcoming.map((booking) => (
                <div
                  key={booking.id}
                  className="flex items-center justify-between gap-4 rounded-md border border-border p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {booking.topic || booking.title}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {formatDateTime(booking.startTime)} ·{' '}
                      {booking.lab?.name ?? 'Lab not set'} · {booking.className}
                    </p>
                  </div>
                  <Badge className="shrink-0">approved</Badge>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Recent Bookings"
          description="Your requests from the last 90 days"
        >
          {data.recent.length === 0 ? (
            <EmptyChart icon={Clock} message="No recent bookings" />
          ) : (
            <div className="space-y-2">
              {data.recent.map((booking) => (
                <div
                  key={booking.id}
                  className="flex items-center justify-between gap-4 rounded-md border border-border p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {booking.topic || booking.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(booking.startTime)}
                    </p>
                  </div>
                  <Badge
                    variant={
                      booking.status === 'approved' ||
                      booking.status === 'completed'
                        ? 'default'
                        : booking.status === 'pending'
                          ? 'secondary'
                          : booking.status === 'rejected' ||
                              booking.status === 'cancelled'
                            ? 'destructive'
                            : 'outline'
                    }
                    className="shrink-0 capitalize"
                  >
                    {booking.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex min-w-0 items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <FlaskConical className="h-4 w-4" />
                Available Chemicals
              </CardTitle>
              <Button variant="link" size="sm" className="h-auto shrink-0 p-0" asChild>
                <Link to="/teacher/chemicals">View all</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {chemicalsQuery.isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
            ) : chemicalsQuery.isError ? (
              <p className="text-sm text-destructive">
                Could not load chemicals: {chemicalsQuery.error.message}
              </p>
            ) : chemicalsQuery.data?.data.length ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Chemical</TableHead>
                      <TableHead>Available</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Expiry</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {chemicalsQuery.data.data.map((chemical) => (
                      <TableRow key={chemical.id}>
                        <TableCell>
                          <div className="font-medium">{chemical.name}</div>
                          {chemical.formula && (
                            <div className="font-mono text-xs text-muted-foreground">
                              {chemical.formula}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {Number(chemical.current_quantity).toLocaleString()}{' '}
                          {chemical.unit}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={chemical.status} />
                        </TableCell>
                        <TableCell>
                          {chemical.expiry_date
                            ? formatDate(chemical.expiry_date)
                            : '—'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No chemicals yet</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex min-w-0 items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Beaker className="h-4 w-4" />
                Available Apparatus
              </CardTitle>
              <Button variant="link" size="sm" className="h-auto shrink-0 p-0" asChild>
                <Link to="/teacher/equipment">View all</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {equipmentQuery.isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
            ) : equipmentQuery.isError ? (
              <p className="text-sm text-destructive">
                Could not load apparatus: {equipmentQuery.error.message}
              </p>
            ) : equipmentQuery.data?.data.length ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Apparatus</TableHead>
                      <TableHead>Available</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Next service</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {equipmentQuery.data.data.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <div className="font-medium">{item.name}</div>
                          {item.category && (
                            <div className="text-xs text-muted-foreground">
                              {item.category}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {Number(item.current_quantity).toLocaleString()}{' '}
                          {item.unit}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={item.status} />
                        </TableCell>
                        <TableCell>
                          {item.next_service_date
                            ? formatDate(item.next_service_date)
                            : '—'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No apparatus yet</p>
            )}
          </CardContent>
        </Card>
      </div>
      </div>
      {newBookingOpen && (
        <NewBookingForm
          open={newBookingOpen}
          onOpenChange={setNewBookingOpen}
        />
      )}
    </>
  )
}
