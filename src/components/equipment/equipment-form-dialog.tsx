import { useEffect } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { FormField } from '@/components/shared/form-field'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  useCreateEquipment,
  useUpdateEquipment,
  type CreateEquipmentBody,
  type Equipment,
  type EquipmentStatus,
  type UpdateEquipmentBody,
} from '@/hooks/queries/use-equipment'
import { dateKeyInEAT } from '@/lib/equipment-dates'
import { StatusBadge } from '@/components/shared/status-badge'

const statuses: EquipmentStatus[] = [
  'operational',
  'maintenance',
  'broken',
  'retired',
]
const categories = [
  'Glassware',
  'Heating Apparatus',
  'Measuring Instrument',
  'Other',
] as const

const equipmentSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(150),
    serialNumber: z.string().trim().max(100, 'Maximum 100 characters'),
    category: z.string().trim().max(100, 'Maximum 100 characters'),
    lastServiceDate: z.string(),
    nextServiceDate: z.string(),
    status: z.enum([
      'safe',
      'low',
      'critical',
      'operational',
      'maintenance',
      'broken',
      'retired',
    ]),
    currentQuantity: z.number().min(0, 'Quantity cannot be negative'),
    minThreshold: z.number().min(0, 'Threshold cannot be negative'),
    unit: z.enum(['pcs', 'set', 'box', 'pair']),
  })
  .superRefine((values, context) => {
    if (
      values.lastServiceDate &&
      values.nextServiceDate &&
      values.nextServiceDate < values.lastServiceDate
    ) {
      context.addIssue({
        code: 'custom',
        path: ['nextServiceDate'],
        message: 'Next service date must be on or after the last service date.',
      })
    }
  })

type EquipmentFormValues = z.infer<typeof equipmentSchema>

interface EquipmentFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  equipment?: Equipment
}

export function EquipmentFormDialog({
  open,
  onOpenChange,
  equipment,
}: EquipmentFormDialogProps) {
  const isEditing = Boolean(equipment)
  const createMutation = useCreateEquipment()
  const updateMutation = useUpdateEquipment(equipment?.id ?? '')
  const isPending = createMutation.isPending || updateMutation.isPending
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<EquipmentFormValues>({
    resolver: zodResolver(equipmentSchema),
    defaultValues: {
      name: '',
      serialNumber: '',
      category: '',
      lastServiceDate: '',
      nextServiceDate: '',
      status: 'operational',
      currentQuantity: 0,
      minThreshold: 0,
      unit: 'pcs',
    },
  })

  useEffect(() => {
    if (!open) return
    reset({
      name: equipment?.name ?? '',
      serialNumber: equipment?.serialNumber ?? '',
      category:
        categories.find((category) => category === equipment?.category) ??
        (equipment?.category ? 'Other' : ''),
      lastServiceDate: equipment?.lastServiceDate?.slice(0, 10) ?? '',
      nextServiceDate: equipment?.nextServiceDate?.slice(0, 10) ?? '',
      status: equipment?.status ?? 'operational',
      currentQuantity: equipment ? Number(equipment.currentQuantity) : 0,
      minThreshold: equipment ? Number(equipment.minThreshold) : 0,
      unit: (['pcs', 'set', 'box', 'pair'].includes(equipment?.unit ?? '')
        ? equipment?.unit
        : 'pcs') as 'pcs' | 'set' | 'box' | 'pair',
    })
  }, [equipment, open, reset])

  function onSubmit(values: EquipmentFormValues) {
    if (equipment) {
      const body: UpdateEquipmentBody = {
        name: values.name,
        serialNumber: values.serialNumber || null,
        category: values.category || null,
        lastServiceDate: values.lastServiceDate || null,
        nextServiceDate: values.nextServiceDate || null,
        status: values.status,
        currentQuantity: values.currentQuantity,
        minThreshold: values.minThreshold,
        unit: values.unit,
      }
      updateMutation.mutate(body, {
        onSuccess: () => onOpenChange(false),
      })
      return
    }

    const body: CreateEquipmentBody = {
      name: values.name,
      serialNumber: values.serialNumber || null,
      category: values.category || null,
      lastServiceDate: values.lastServiceDate || null,
      nextServiceDate: values.nextServiceDate || null,
      currentQuantity: values.currentQuantity,
      minThreshold: values.minThreshold,
      unit: values.unit,
    }
    createMutation.mutate(body, {
      onSuccess: () => onOpenChange(false),
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isPending) onOpenChange(nextOpen)
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {isEditing ? 'Edit equipment' : 'Add equipment'}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? 'Manage equipment details and service schedule.'
              : 'Manage apparatus, glassware and machine inventory. Chemicals are tracked separately.'}
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="grid gap-4 sm:grid-cols-2"
        >
          <FormField
            id="equipment-name"
            label="Name"
            maxLength={150}
            error={errors.name?.message}
            registration={register('name')}
          />
          <FormField
            id="equipment-serial"
            label="Serial number (optional)"
            maxLength={100}
            error={errors.serialNumber?.message}
            registration={register('serialNumber')}
          />
          <div className="space-y-2">
            <Label htmlFor="equipment-category">Category</Label>
            <Select
              value={watch('category') || 'none'}
              onValueChange={(value) =>
                setValue('category', value === 'none' ? '' : value, {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
            >
              <SelectTrigger
                id="equipment-category"
                aria-invalid={Boolean(errors.category)}
              >
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Select category</SelectItem>
                {categories.map((category) => (
                  <SelectItem key={category} value={category}>
                    {category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.category?.message && (
              <p className="text-sm text-destructive">
                {errors.category.message}
              </p>
            )}
          </div>
          <FormField
            id="equipment-current-quantity"
            label="Current quantity"
            type="number"
            min={0}
            step="0.001"
            helperText="Enter a numeric stock count; choose its unit separately."
            error={errors.currentQuantity?.message}
            registration={register('currentQuantity', { valueAsNumber: true })}
          />
          <FormField
            id="equipment-min-threshold"
            label="Minimum threshold"
            type="number"
            min={0}
            step="0.001"
            error={errors.minThreshold?.message}
            registration={register('minThreshold', { valueAsNumber: true })}
          />
          <div className="space-y-2">
            <Label htmlFor="equipment-unit">Unit</Label>
            <Select
              value={watch('unit')}
              onValueChange={(value) =>
                setValue('unit', value as 'pcs' | 'set' | 'box' | 'pair', {
                  shouldValidate: true,
                })
              }
            >
              <SelectTrigger id="equipment-unit">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(['pcs', 'set', 'box', 'pair'] as const).map((unit) => (
                  <SelectItem key={unit} value={unit}>
                    {unit}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Calculated stock status</Label>
            <StatusBadge
              status={
                (watch('currentQuantity') ?? 0) <= 0
                  ? 'critical'
                  : (watch('currentQuantity') ?? 0) <=
                      (watch('minThreshold') ?? 0)
                    ? 'low'
                    : 'safe'
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="equipment-last-service">
              Last service date (optional)
            </Label>
            <input
              id="equipment-last-service"
              type="date"
              max={dateKeyInEAT()}
              aria-invalid={Boolean(errors.lastServiceDate)}
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              {...register('lastServiceDate')}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="equipment-next-service">
              Next service date (optional)
            </Label>
            <input
              id="equipment-next-service"
              type="date"
              aria-invalid={Boolean(errors.nextServiceDate)}
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              {...register('nextServiceDate')}
            />
            {errors.nextServiceDate?.message ? (
              <p className="text-sm text-destructive">
                {errors.nextServiceDate.message}
              </p>
            ) : watch('nextServiceDate') &&
              watch('nextServiceDate') < dateKeyInEAT() ? (
              <p className="text-xs text-warning-soft-foreground">
                This date is in the past. You can still save it, but it will be
                marked overdue.
              </p>
            ) : null}
          </div>
          {equipment && (
            <div className="space-y-2">
              <Label htmlFor="equipment-status">Status</Label>
              <Select
                value={watch('status')}
                onValueChange={(value) => {
                  const status = statuses.find(
                    (candidate) => candidate === value,
                  )
                  if (status) {
                    setValue('status', status, {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }
                }}
              >
                <SelectTrigger id="equipment-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statuses.map((status) => (
                    <SelectItem key={status} value={status}>
                      {status[0].toUpperCase() + status.slice(1)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <DialogFooter className="sm:col-span-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Saving…' : isEditing ? 'Save changes' : 'Add equipment'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
