import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

const STATUS_STYLES: Record<string, string> = {
  active: 'bg-success-soft text-success-soft-foreground border-success/30',
  pending: 'bg-warning-soft text-warning-soft-foreground border-warning/30',
  inactive: 'bg-muted text-muted-foreground border-border',
  unpaid: 'bg-destructive-soft text-destructive-soft-foreground border-destructive/30',
  paid: 'bg-success-soft text-success-soft-foreground border-success/30',
  waived: 'bg-muted text-muted-foreground border-border',
  approved: 'bg-primary-soft text-primary-soft-foreground border-primary/30',
  rejected: 'bg-destructive-soft text-destructive-soft-foreground border-destructive/30',
  completed: 'bg-success-soft text-success-soft-foreground border-success/30',
  cancelled: 'bg-muted text-muted-foreground border-border',
  expired: 'bg-warning-soft text-warning-soft-foreground border-warning/30',
  locked: 'bg-destructive-soft text-destructive-soft-foreground border-destructive/30',
  revoked: 'bg-destructive-soft text-destructive-soft-foreground border-destructive/30',
  safe: 'bg-success-soft text-success-soft-foreground border-success/30',
  low: 'bg-warning-soft text-warning-soft-foreground border-warning/30',
  critical: 'bg-destructive-soft text-destructive-soft-foreground border-destructive/30',
  operational: 'bg-success-soft text-success-soft-foreground border-success/30',
  maintenance: 'bg-warning-soft text-warning-soft-foreground border-warning/30',
  broken: 'bg-destructive-soft text-destructive-soft-foreground border-destructive/30',
  retired: 'bg-muted text-muted-foreground border-border',
}

export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge
      variant="outline"
      className={cn('capitalize', STATUS_STYLES[status] ?? '')}
    >
      {status}
    </Badge>
  )
}
