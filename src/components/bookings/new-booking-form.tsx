import { useEffect, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import {
  bookingItemKey,
  ItemsSelector,
} from '@/components/bookings/items-selector'
import { FormField } from '@/components/shared/form-field'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  useCreateBooking,
  useLabs,
  type BookingItem,
} from '@/hooks/queries/use-bookings'
import { useChemicals } from '@/hooks/queries/use-chemicals'
import { useEquipment } from '@/hooks/queries/use-equipment'
import {
  dateTimeLocalToISO,
  minBookingDateTime,
} from '@/lib/date'
import { getChemicalBookingBlockReason } from '@/lib/chemical-booking-availability'

const bookingSchema = z
  .object({
    labId: z.string().min(1, 'Select a lab'),
    title: z.string().trim().min(1, 'Title is required').max(255),
    topic: z.string().trim().min(1, 'Topic is required').max(255),
    className: z.string().trim().min(1, 'Class is required').max(50),
    studentCount: z
      .number()
      .int('Enter a whole number')
      .min(1, 'At least one student is required')
      .max(10000, 'Maximum 10,000 students'),
    startTime: z.string().min(1, 'Start time is required'),
    endTime: z.string().min(1, 'End time is required'),
    priority: z.enum(['normal', 'urgent']),
    description: z.string(),
  })
  .superRefine((values, context) => {
    if (values.startTime && values.startTime < minBookingDateTime()) {
      context.addIssue({
        code: 'custom',
        path: ['startTime'],
        message: 'Start time must be at least 15 minutes from now.',
      })
    }
    if (values.startTime && values.endTime) {
      if (values.endTime <= values.startTime) {
        context.addIssue({
          code: 'custom',
          path: ['endTime'],
          message: 'End time must be after start time.',
        })
      }
    }
  })

const requestedItemsSchema = z.array(
  z
    .object({
      quantity: z.coerce.number().positive(),
      chemical: z
        .object({
          currentQuantity: z.coerce.number(),
          expiryDate: z.string().nullable().optional(),
        })
        .nullable()
        .optional(),
      equipment: z
        .object({
          currentQuantity: z.coerce.number(),
          status: z.string().optional(),
        })
        .nullable()
        .optional(),
      chemicalId: z.string().nullable().optional(),
      equipmentId: z.string().nullable().optional(),
    })
    .superRefine((item, context) => {
      if (Boolean(item.chemicalId) === Boolean(item.equipmentId)) {
        context.addIssue({
          code: 'custom',
          path: ['quantity'],
          message: 'Requested item is no longer available',
        })
        return
      }
      if (item.chemicalId) {
        if (!item.chemical) {
          context.addIssue({
            code: 'custom',
            path: ['quantity'],
            message: 'Chemical is no longer available.',
          })
          return
        }
        const chemicalBlockReason = getChemicalBookingBlockReason(item.chemical)
        if (chemicalBlockReason) {
          context.addIssue({
            code: 'custom',
            path: ['quantity'],
            message:
              chemicalBlockReason === 'expired'
                ? 'Chemical has expired and cannot be booked.'
                : chemicalBlockReason === 'expiring_soon'
                  ? 'Chemical expires within 30 days and cannot be booked.'
                  : chemicalBlockReason === 'out_of_stock'
                    ? 'Chemical is out of stock.'
                    : 'Chemical is no longer available.',
          })
          return
        }
      }
      const available =
        item.chemical?.currentQuantity ?? item.equipment?.currentQuantity
      const equipmentUnavailable =
        item.equipmentId &&
        (!item.equipment ||
          item.equipment.status === 'retired' ||
          item.equipment.status === 'broken')
      if (available === undefined || equipmentUnavailable) {
        context.addIssue({
          code: 'custom',
          path: ['quantity'],
          message: 'Requested item is no longer available',
        })
      } else if (item.quantity > available) {
        context.addIssue({
          code: 'custom',
          path: ['quantity'],
          message: 'Requested quantity exceeds available stock',
        })
      }
    }),
)

type BookingFormValues = z.infer<typeof bookingSchema>

function getInvalidRequestedItemKeys(items: BookingItem[]): string[] {
  return items
    .filter((item) => {
      const quantity = Number(item.quantity)
      const available = Number(
        item.chemical?.currentQuantity ?? item.equipment?.currentQuantity,
      )
      return (
        !Number.isFinite(quantity) ||
        quantity <= 0 ||
        !Number.isFinite(available) ||
        quantity > available ||
        Boolean(
          item.chemicalId &&
            (!item.chemical ||
              getChemicalBookingBlockReason(item.chemical) !== null),
        ) ||
        Boolean(
          item.equipmentId &&
            (!item.equipment ||
              item.equipment.status === 'retired' ||
              item.equipment.status === 'broken'),
        )
      )
    })
    .map(bookingItemKey)
}

function mergeRequestedItems(items: BookingItem[]): BookingItem[] {
  const mergedItems = new Map<string, BookingItem>()
  for (const item of items) {
    const key = bookingItemKey(item)
    const existing = mergedItems.get(key)
    mergedItems.set(
      key,
      existing
        ? {
            ...existing,
            quantity: Number(
              (Number(existing.quantity) + Number(item.quantity)).toFixed(3),
            ),
          }
        : { ...item },
    )
  }
  return [...mergedItems.values()]
}

interface NewBookingFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function NewBookingForm({ open, onOpenChange }: NewBookingFormProps) {
  const labsQuery = useLabs()
  const chemicalsQuery = useChemicals({
    page: 1,
    limit: 100,
    includeInactive: false,
  })
  const equipmentQuery = useEquipment({ page: 1, limit: 100 })
  const createMutation = useCreateBooking()
  const [items, setItems] = useState<BookingItem[]>([])
  const [invalidItemKeys, setInvalidItemKeys] = useState<string[]>([])
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<BookingFormValues>({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      labId: '',
      title: '',
      topic: '',
      className: '',
      studentCount: 1,
      startTime: '',
      endTime: '',
      priority: 'normal',
      description: '',
    },
  })

  useEffect(() => {
    if (open) {
      reset()
      setItems([])
      setInvalidItemKeys([])
    }
  }, [open, reset])

  async function onSubmit(values: BookingFormValues) {
    let currentItems = items
    if (items.length > 0) {
      const [chemicalStock, equipmentStock] = await Promise.all([
        items.some((item) => item.chemicalId)
          ? chemicalsQuery.refetch()
          : Promise.resolve(undefined),
        items.some((item) => item.equipmentId)
          ? equipmentQuery.refetch()
          : Promise.resolve(undefined),
      ])
      if (chemicalStock?.isError || equipmentStock?.isError) {
        toast.error('Could not verify available stock. Please try again.')
        return
      }
      currentItems = items.map((item) => ({
        ...item,
        chemical: item.chemicalId
          ? (chemicalStock?.data?.data.find(
              (chemical) => chemical.id === item.chemicalId,
            ) ?? null)
          : item.chemical,
        equipment: item.equipmentId
          ? (equipmentStock?.data?.data.find(
              (equipment) => equipment.id === item.equipmentId,
            ) ?? null)
          : item.equipment,
      }))
      setItems(currentItems)
    }

    currentItems = mergeRequestedItems(currentItems)
    setItems(currentItems)
    const itemValidation = requestedItemsSchema.safeParse(currentItems)
    const invalidRequestedItemKeys = getInvalidRequestedItemKeys(currentItems)
    const invalidIndexes = new Set(
      (itemValidation.success ? [] : itemValidation.error.issues)
        .map((issue) => issue.path[0])
        .filter((index): index is number => typeof index === 'number'),
    )
    const schemaInvalidKeys = currentItems
      .filter((_, index) => invalidIndexes.has(index))
      .map(bookingItemKey)
    const nextInvalidItemKeys = [
      ...new Set([...invalidRequestedItemKeys, ...schemaInvalidKeys]),
    ]
    if (
      !itemValidation.success ||
      nextInvalidItemKeys.length > 0
    ) {
      const validationMessages = itemValidation.success
        ? []
        : itemValidation.error.issues.map((issue) => issue.message)
      setInvalidItemKeys(nextInvalidItemKeys)
      const hasStockError = validationMessages.includes(
        'Requested quantity exceeds available stock',
      )
      const validationMessage = itemValidation.success
        ? undefined
        : validationMessages[0]
      toast.error(
        hasStockError
          ? 'Requested quantity exceeds available stock'
          : validationMessage ?? 'Requested item is no longer available',
      )
      return
    }
    setInvalidItemKeys([])
    createMutation.mutate(
      {
        labId: values.labId,
        title: values.title,
        topic: values.topic,
        className: values.className,
        studentCount: values.studentCount,
        startTime: dateTimeLocalToISO(values.startTime),
        endTime: dateTimeLocalToISO(values.endTime),
        priority: values.priority,
        description: values.description.trim() || undefined,
        items: currentItems.map((item) => ({
          item_type: item.chemicalId ? 'chemical' : 'equipment',
          item_id: item.chemicalId ?? item.equipmentId!,
          quantity: Number(item.quantity),
        })),
      },
      {
        onSuccess: (booking) => {
          const messages =
            booking.warnings?.map((warning) => warning.message) ?? []
          if (messages.length) {
            toast.warning('Booking submitted with preparation warnings', {
              description: messages.join(' '),
            })
          }
          reset()
          setItems([])
          setInvalidItemKeys([])
          onOpenChange(false)
        },
      },
    )
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!createMutation.isPending) onOpenChange(nextOpen)
      }}
    >
      <DialogContent
        className="grid max-h-[92vh] w-[95vw] max-w-[95vw] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden p-0 lg:max-w-5xl"
        onEscapeKeyDown={(event) => {
          if (createMutation.isPending) event.preventDefault()
        }}
        onInteractOutside={(event) => {
          if (createMutation.isPending) event.preventDefault()
        }}
      >
        <DialogHeader className="border-b p-4 pr-12 text-left sm:p-6 sm:pr-14">
          <DialogTitle>New Booking</DialogTitle>
          <DialogDescription>
            Request a laboratory session for your class.
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 overflow-y-auto p-3 sm:p-4">
          {labsQuery.isError ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-6">
              <p className="font-medium">Could not load labs</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {labsQuery.error.message}
              </p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => void labsQuery.refetch()}
              >
                Try again
              </Button>
            </div>
          ) : (
            <form
              id="new-booking-form"
              onSubmit={handleSubmit(onSubmit)}
              className="min-w-0 space-y-4"
            >
              <Card>
                <CardHeader className="p-4 pb-2">
                  <CardTitle className="text-base">Session details</CardTitle>
                  <CardDescription>
                    Describe the class and planned laboratory session.
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid grid-cols-1 gap-3 p-4 pt-0 md:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="booking-lab">Lab</Label>
              <Select
                value={watch('labId')}
                onValueChange={(value) =>
                  setValue('labId', value, {
                    shouldDirty: true,
                    shouldValidate: true,
                  })
                }
                disabled={labsQuery.isLoading}
              >
                <SelectTrigger id="booking-lab" aria-invalid={Boolean(errors.labId)}>
                  <SelectValue
                    placeholder={
                      labsQuery.isLoading ? 'Loading labs…' : 'Select lab'
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {(labsQuery.data ?? []).map((lab) => (
                    <SelectItem key={lab.id} value={lab.id}>
                      {lab.name}
                      {lab.location ? ` · ${lab.location}` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.labId?.message && (
                <p className="text-sm text-destructive">
                  {errors.labId.message}
                </p>
              )}
              {labsQuery.data?.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  No active labs are available. Contact your Dean.
                </p>
              )}
            </div>
            <FormField
              id="booking-title"
              label="Title"
              maxLength={255}
              error={errors.title?.message}
              registration={register('title')}
            />
            <FormField
              id="booking-topic"
              label="Topic"
              maxLength={255}
              error={errors.topic?.message}
              registration={register('topic')}
            />
            <FormField
              id="booking-class"
              label="Class"
              placeholder="e.g., Form 4A"
              maxLength={50}
              error={errors.className?.message}
              registration={register('className')}
            />
            <FormField
              id="booking-student-count"
              label="Student count"
              type="number"
              min="1"
              max="10000"
              step="1"
              inputMode="numeric"
              error={errors.studentCount?.message}
              registration={register('studentCount', {
                valueAsNumber: true,
              })}
            />
            <div className="space-y-2">
              <Label htmlFor="booking-priority">Priority</Label>
              <Select
                value={watch('priority')}
                onValueChange={(value) => {
                  if (value === 'normal' || value === 'urgent') {
                    setValue('priority', value, {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }
                }}
              >
                <SelectTrigger id="booking-priority">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 lg:col-span-3">
              <Label htmlFor="booking-description">Description (optional)</Label>
              <Textarea
                id="booking-description"
                placeholder="Add any details that will help the lab prepare."
                rows={3}
                {...register('description')}
              />
              {errors.description?.message && (
                <p className="text-sm text-destructive">
                  {errors.description.message}
                </p>
              )}
            </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="p-4 pb-2">
                  <CardTitle className="text-base">Schedule</CardTitle>
                  <CardDescription>
                    Times are entered and displayed in East Africa Time (EAT).
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid grid-cols-1 gap-3 p-4 pt-0 md:grid-cols-2">
                  <FormField
                    id="booking-start-time"
                    label="Start time"
                    type="datetime-local"
                    min={minBookingDateTime()}
                    error={errors.startTime?.message}
                    registration={register('startTime')}
                  />
                  <FormField
                    id="booking-end-time"
                    label="End time"
                    type="datetime-local"
                    min={watch('startTime') || minBookingDateTime()}
                    error={errors.endTime?.message}
                    registration={register('endTime')}
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="p-4 pb-2">
                  <CardTitle className="text-base">Requested items</CardTitle>
                  <CardDescription>
                    You can submit without items; the technician can prepare them.
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-4 pt-0">
                  <ItemsSelector
                    items={items}
                    onChange={(nextItems) => {
                      const uniqueItems = mergeRequestedItems(nextItems)
                      setItems(uniqueItems)
                      setInvalidItemKeys(
                        getInvalidRequestedItemKeys(uniqueItems),
                      )
                    }}
                    onInvalidItemKeysChange={setInvalidItemKeys}
                    invalidItemKeys={invalidItemKeys}
                  />
                </CardContent>
              </Card>
            </form>
          )}
        </div>
        <DialogFooter className="gap-2 border-t p-4 sm:p-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={createMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="new-booking-form"
            disabled={
              createMutation.isPending ||
              labsQuery.isError ||
              invalidItemKeys.length > 0 ||
              getInvalidRequestedItemKeys(mergeRequestedItems(items)).length > 0
            }
          >
            {createMutation.isPending ? 'Submitting…' : 'Submit booking request'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
