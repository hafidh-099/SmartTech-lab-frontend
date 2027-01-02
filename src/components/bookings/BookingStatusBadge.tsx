import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { BookingStatus } from '@/hooks/queries/use-bookings'

const STATUS_STYLES: Record<BookingStatus, string> = {
  pending:
    'border-warning/30 bg-warning-soft text-warning-soft-foreground',
  approved:
    'border-success/30 bg-success-soft text-success-soft-foreground',
  rejected:
    'border-destructive/30 bg-destructive-soft text-destructive-soft-foreground',
  completed:
    'border-primary/30 bg-primary-soft text-primary-soft-foreground',
  cancelled:
    'border-border bg-muted text-muted-foreground',
}

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  return (
    <Badge variant="outline" className={cn('capitalize', STATUS_STYLES[status])}>
      {status}
    </Badge>
  )
}
