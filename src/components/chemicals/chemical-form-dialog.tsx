import { useEffect } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { FormField } from '@/components/shared/form-field'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  useCreateChemical,
  useUpdateChemical,
  type Chemical,
  type ChemicalUnit,
  type CreateChemicalBody,
  type UpdateChemicalBody,
} from '@/hooks/queries/use-chemicals'

const units: ChemicalUnit[] = ['g', 'mL', 'L', 'mol']

const chemicalDetailsSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(150),
  formula: z.string().trim().max(50, 'Formula must not exceed 50 characters'),
  unit: z.enum(['g', 'mL', 'L', 'mol']),
  minThreshold: z
    .number()
    .min(0, 'Minimum threshold cannot be negative')
    .max(999_999_999.999),
  expiryDate: z.string(),
})

const editChemicalFormSchema = chemicalDetailsSchema.extend({
  expiryDate: z.string().refine(
    (value) => !value || toIsoDate(value) !== null,
    'Expiry date must be a valid date',
  ),
})
const createChemicalFormSchema = chemicalDetailsSchema
  .extend({
    currentQuantity: z
      .number()
      .positive('Initial quantity must be greater than zero')
      .max(999_999_999.999),
  })
  .superRefine((values, context) => {
    if (values.expiryDate && values.expiryDate < todayString()) {
      context.addIssue({
        code: 'custom',
        path: ['expiryDate'],
        message: 'Expiry date cannot be in the past.',
      })
    }
  })

type EditChemicalFormValues = z.infer<typeof editChemicalFormSchema>
type CreateChemicalFormValues = z.infer<typeof createChemicalFormSchema>

interface ChemicalFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  chemical?: Chemical
}

interface ChemicalFormFieldsProps {
  isPending: boolean
  onCancel: () => void
}

function todayString() {
  const today = new Date()
  const localDate = new Date(
    today.getTime() - today.getTimezoneOffset() * 60_000,
  )
  return localDate.toISOString().slice(0, 10)
}

function toIsoDate(value: string | Date | null | undefined): string | null {
  if (value == null || value === '') return null
  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? null
      : value.toISOString().slice(0, 10)
  }

  const isoDate = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  const localizedDate = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value)
  const normalized = isoDate
    ? value
    : localizedDate
      ? `${localizedDate[3]}-${localizedDate[2]}-${localizedDate[1]}`
      : null
  if (!normalized) return null

  const date = new Date(`${normalized}T00:00:00.000Z`)
  return Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== normalized
    ? null
    : normalized
}

function ChemicalUnitField({
  unit,
  onChange,
}: {
  unit: ChemicalUnit
  onChange: (unit: ChemicalUnit) => void
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor="chemical-unit">Unit</Label>
      <Select
        value={unit}
        onValueChange={(value) => {
          const nextUnit = units.find((candidate) => candidate === value)
          if (nextUnit) onChange(nextUnit)
        }}
      >
        <SelectTrigger id="chemical-unit">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {units.map((option) => (
            <SelectItem key={option} value={option}>
              {option}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

function EditChemicalForm({
  open,
  chemical,
  isPending,
  onCancel,
  onSave,
}: ChemicalFormFieldsProps & {
  open: boolean
  chemical: Chemical
  onSave: (body: UpdateChemicalBody) => void
}) {
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<EditChemicalFormValues>({
    resolver: zodResolver(editChemicalFormSchema),
    defaultValues: {
      name: '',
      formula: '',
      unit: 'g',
      minThreshold: 0,
      expiryDate: '',
    },
  })
  const selectedUnit = watch('unit')

  useEffect(() => {
    if (!open) return
    reset({
      name: chemical.name,
      formula: chemical.formula ?? '',
      unit: chemical.unit,
      minThreshold: Number(chemical.minThreshold),
      expiryDate: chemical.expiryDate?.slice(0, 10) ?? '',
    })
  }, [chemical, open, reset])

  function onSubmit(values: EditChemicalFormValues) {
    onSave({
      name: values.name,
      formula: values.formula || null,
      unit: values.unit,
      min_threshold: Number(values.minThreshold),
      expiry_date: toIsoDate(values.expiryDate),
    })
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="grid gap-4 sm:grid-cols-2"
    >
      <p className="text-sm text-muted-foreground sm:col-span-2">
        Current stock: {Number(chemical.currentQuantity)} {chemical.unit}
      </p>
      <FormField
        id="chemical-name"
        label="Name"
        maxLength={150}
        error={errors.name?.message}
        registration={register('name')}
      />
      <FormField
        id="chemical-formula"
        label="Formula (optional)"
        maxLength={50}
        error={errors.formula?.message}
        registration={register('formula')}
      />
      <ChemicalUnitField
        unit={selectedUnit}
        onChange={(unit) =>
          setValue('unit', unit, {
            shouldDirty: true,
            shouldValidate: true,
          })
        }
      />
      <FormField
        id="chemical-threshold"
        label="Minimum threshold"
        type="number"
        inputMode="decimal"
        min="0"
        step="0.001"
        error={errors.minThreshold?.message}
        registration={register('minThreshold', { valueAsNumber: true })}
      />
      <div className="space-y-2">
        <Label htmlFor="chemical-expiry">Expiry date (optional)</Label>
        <input
          id="chemical-expiry"
          type="date"
          className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          {...register('expiryDate')}
        />
        {errors.expiryDate && (
          <p className="text-sm text-destructive">
            {errors.expiryDate.message}
          </p>
        )}
      </div>
      <DialogFooter className="sm:col-span-2">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isPending}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? 'Saving…' : 'Save changes'}
        </Button>
      </DialogFooter>
    </form>
  )
}

function CreateChemicalForm({
  open,
  isPending,
  onCancel,
  onSave,
}: ChemicalFormFieldsProps & {
  open: boolean
  onSave: (body: CreateChemicalBody) => void
}) {
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CreateChemicalFormValues>({
    resolver: zodResolver(createChemicalFormSchema),
    defaultValues: {
      name: '',
      formula: '',
      unit: 'g',
      currentQuantity: 0,
      minThreshold: 0,
      expiryDate: '',
    },
  })
  const selectedUnit = watch('unit')

  useEffect(() => {
    if (open) {
      reset({
        name: '',
        formula: '',
        unit: 'g',
        currentQuantity: 0,
        minThreshold: 0,
        expiryDate: '',
      })
    }
  }, [open, reset])

  function onSubmit(values: CreateChemicalFormValues) {
    onSave({
      name: values.name,
      formula: values.formula || undefined,
      unit: values.unit,
      currentQuantity: values.currentQuantity,
      minThreshold: values.minThreshold,
      expiryDate: values.expiryDate || undefined,
    })
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="grid gap-4 sm:grid-cols-2"
    >
      <FormField
        id="chemical-name"
        label="Name"
        maxLength={150}
        error={errors.name?.message}
        registration={register('name')}
      />
      <FormField
        id="chemical-formula"
        label="Formula (optional)"
        maxLength={50}
        error={errors.formula?.message}
        registration={register('formula')}
      />
      <ChemicalUnitField
        unit={selectedUnit}
        onChange={(unit) =>
          setValue('unit', unit, {
            shouldDirty: true,
            shouldValidate: true,
          })
        }
      />
      <FormField
        id="chemical-current-quantity"
        label={`Initial quantity (${selectedUnit})`}
        type="number"
        inputMode="decimal"
        min="0.001"
        step="0.001"
        error={errors.currentQuantity?.message}
        registration={register('currentQuantity', { valueAsNumber: true })}
      />
      <FormField
        id="chemical-threshold"
        label={`Minimum threshold (${selectedUnit})`}
        type="number"
        inputMode="decimal"
        min="0"
        step="0.001"
        error={errors.minThreshold?.message}
        registration={register('minThreshold', { valueAsNumber: true })}
      />
      <div className="space-y-2">
        <Label htmlFor="chemical-expiry">Expiry date (optional)</Label>
        <input
          id="chemical-expiry"
          type="date"
          min={todayString()}
          className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          {...register('expiryDate')}
        />
        {errors.expiryDate && (
          <p className="text-sm text-destructive">
            {errors.expiryDate.message}
          </p>
        )}
      </div>
      <DialogFooter className="sm:col-span-2">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isPending}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? 'Saving…' : 'Add chemical'}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function ChemicalFormDialog({
  open,
  onOpenChange,
  chemical,
}: ChemicalFormDialogProps) {
  const createMutation = useCreateChemical()
  const updateMutation = useUpdateChemical(chemical?.id ?? '')
  const isPending = createMutation.isPending || updateMutation.isPending

  function saveChemical(body: CreateChemicalBody) {
    createMutation.mutate(body, {
      onSuccess: () => onOpenChange(false),
    })
  }

  function updateChemical(body: UpdateChemicalBody) {
    updateMutation.mutate(body, {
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
            {chemical ? 'Edit chemical' : 'Add chemical'}
          </DialogTitle>
          <DialogDescription>
            {chemical
              ? 'Update chemical details. To change stock, use Restock.'
              : 'Add a chemical and record its initial stock.'}
          </DialogDescription>
        </DialogHeader>
        {chemical ? (
          <EditChemicalForm
            open={open}
            chemical={chemical}
            isPending={isPending}
            onCancel={() => onOpenChange(false)}
            onSave={updateChemical}
          />
        ) : (
          <CreateChemicalForm
            open={open}
            isPending={isPending}
            onCancel={() => onOpenChange(false)}
            onSave={saveChemical}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
