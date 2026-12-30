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
import { Textarea } from '@/components/ui/textarea'
import { useChemicals } from '@/hooks/queries/use-chemicals'
import { useEquipment } from '@/hooks/queries/use-equipment'
import {
  useLogBreakage,
  type CreateBreakageBody,
} from '@/hooks/queries/use-breakages'

const logBreakageSchema = z
  .object({
    itemType: z.enum(['equipment', 'chemical']),
    chemicalId: z.string(),
    equipmentId: z.string(),
    studentName: z.string().trim().min(1, 'Student name is required').max(255),
    studentClass: z.string().trim().min(1, 'Student class is required').max(50),
    quantity: z.number().int().min(1, 'Quantity must be greater than zero'),
    penaltyAmount: z
      .number()
      .min(0, 'Penalty cannot be negative')
      .max(9999999999.99, 'Penalty is too large'),
    notes: z.string().max(4000, 'Notes are too long'),
  })
  .superRefine((values, context) => {
    if (values.itemType === 'chemical' && !values.chemicalId) {
      context.addIssue({
        code: 'custom',
        path: ['chemicalId'],
        message: 'Select a chemical',
      })
    }
    if (values.itemType === 'chemical' && values.equipmentId) {
      context.addIssue({
        code: 'custom',
        path: ['equipmentId'],
        message: 'Equipment cannot be linked to a chemical breakage',
      })
    }
    if (values.itemType === 'equipment' && !values.equipmentId) {
      context.addIssue({
        code: 'custom',
        path: ['equipmentId'],
        message: 'Select equipment',
      })
    }
    if (values.itemType === 'equipment' && values.chemicalId) {
      context.addIssue({
        code: 'custom',
        path: ['chemicalId'],
        message: 'Chemical cannot be linked to an equipment breakage',
      })
    }
  })

type LogBreakageValues = z.infer<typeof logBreakageSchema>

interface LogBreakageDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function LogBreakageDialog({
  open,
  onOpenChange,
}: LogBreakageDialogProps) {
  const mutation = useLogBreakage()
  const chemicalsQuery = useChemicals({ page: 1, limit: 100 })
  const equipmentQuery = useEquipment({ page: 1, limit: 100 })
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    setError,
    watch,
    formState: { errors },
  } = useForm<LogBreakageValues>({
    resolver: zodResolver(logBreakageSchema),
    defaultValues: {
      itemType: 'equipment',
      chemicalId: '',
      equipmentId: '',
      studentName: '',
      studentClass: '',
      quantity: 1,
      penaltyAmount: 0,
      notes: '',
    },
  })
  const itemType = watch('itemType')
  const chemicalId = watch('chemicalId')
  const quantity = watch('quantity')
  const equipmentId = watch('equipmentId')
  const selectedChemical = chemicalsQuery.data?.data.find(
    (chemical) => chemical.id === chemicalId,
  )
  const selectedEquipment = equipmentQuery.data?.data.find(
    (equipment) => equipment.id === equipmentId,
  )
  const exceedsEquipmentStock =
    itemType === 'equipment' &&
    selectedEquipment !== undefined &&
    Number.isFinite(quantity) &&
    quantity > Number(selectedEquipment.currentQuantity)
  const exceedsStock =
    itemType === 'chemical' &&
    selectedChemical !== undefined &&
    Number.isFinite(quantity) &&
    quantity > Number(selectedChemical.currentQuantity)

  useEffect(() => {
    if (open) reset()
  }, [open, reset])

  function changeItemType(value: string) {
    const next = value as LogBreakageValues['itemType']
    setValue('itemType', next, { shouldValidate: true })
    setValue('chemicalId', '', { shouldValidate: true })
    setValue('equipmentId', '', { shouldValidate: true })
  }

  function onSubmit(values: LogBreakageValues) {
    if (
      values.itemType === 'chemical' &&
      selectedChemical &&
      values.quantity > Number(selectedChemical.currentQuantity)
    ) {
      setError('quantity', {
        message: `Only ${selectedChemical.currentQuantity} ${selectedChemical.unit} available.`,
      })
      return
    }
    if (
      values.itemType === 'equipment' &&
      selectedEquipment &&
      values.quantity > Number(selectedEquipment.currentQuantity)
    ) {
      setError('quantity', {
        message: `Only ${selectedEquipment.currentQuantity} ${selectedEquipment.unit} available.`,
      })
      return
    }
    const selectedName =
      values.itemType === 'chemical'
        ? selectedChemical?.name
        : selectedEquipment?.name
    if (!selectedName) {
      setError(
        values.itemType === 'chemical' ? 'chemicalId' : 'equipmentId',
        { message: 'Select an available inventory item' },
      )
      return
    }
    const body: CreateBreakageBody = {
      item_type: values.itemType,
      item_name: selectedName,
      student_name: values.studentName,
      student_class: values.studentClass,
      quantity: values.quantity,
      penalty_amount: values.penaltyAmount,
      notes: values.notes,
      chemical_id:
        values.itemType === 'chemical' ? values.chemicalId : undefined,
      equipment_id:
        values.itemType === 'equipment' ? values.equipmentId : undefined,
    }
    mutation.mutate(body, {
      onSuccess: () => onOpenChange(false),
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!mutation.isPending) onOpenChange(nextOpen)
      }}
    >
      <DialogContent className="grid max-h-[90vh] grid-rows-[auto_minmax(0,1fr)] overflow-hidden p-0">
        <DialogHeader className="border-b p-4 pr-12 text-left sm:p-6 sm:pr-14">
          <DialogTitle>Log breakage</DialogTitle>
          <DialogDescription>
            Record a damaged item and the associated student penalty.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex min-h-0 flex-col overflow-hidden"
        >
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
            <div className="space-y-2">
              <Label htmlFor="breakage-item-type">Item type</Label>
              <Select value={itemType} onValueChange={changeItemType}>
                <SelectTrigger id="breakage-item-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="chemical">Chemical</SelectItem>
                  <SelectItem value="equipment">Equipment</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {itemType === 'chemical' && (
              <div className="space-y-2">
                <Label htmlFor="breakage-chemical">Linked chemical</Label>
                <Select
                  value={chemicalId || 'none'}
                  onValueChange={(value) =>
                    setValue('chemicalId', value === 'none' ? '' : value, {
                      shouldValidate: true,
                    })
                  }
                >
                  <SelectTrigger id="breakage-chemical">
                    <SelectValue placeholder="Select a chemical" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Select a chemical</SelectItem>
                    {(chemicalsQuery.data?.data ?? [])
                      .filter((chemical) => chemical.isActive)
                      .map((chemical) => (
                        <SelectItem key={chemical.id} value={chemical.id}>
                          {chemical.name} · {chemical.currentQuantity}{' '}
                          {chemical.unit}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                {selectedChemical && (
                  <p className="text-sm text-muted-foreground">
                    Selected: {selectedChemical.name} (
                    {selectedChemical.formula || '—'}) ·{' '}
                    {selectedChemical.currentQuantity} {selectedChemical.unit}
                  </p>
                )}
                {errors.chemicalId && (
                  <p className="text-sm text-destructive">
                    {errors.chemicalId.message}
                  </p>
                )}
                {chemicalsQuery.isError && (
                  <p className="text-sm text-destructive">
                    Could not load chemicals. Please retry.
                  </p>
                )}
              </div>
            )}
            {itemType === 'equipment' && (
              <div className="space-y-2">
                <Label htmlFor="breakage-equipment">Linked equipment</Label>
                <Select
                  value={equipmentId || 'none'}
                  onValueChange={(value) =>
                    setValue('equipmentId', value === 'none' ? '' : value, {
                      shouldValidate: true,
                    })
                  }
                >
                  <SelectTrigger id="breakage-equipment">
                    <SelectValue placeholder="Select equipment" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Select equipment</SelectItem>
                    {(equipmentQuery.data?.data ?? []).map((equipment) => (
                      <SelectItem key={equipment.id} value={equipment.id}>
                        {equipment.name} ·{' '}
                        {equipment.category || 'Uncategorised'} ·{' '}
                        {equipment.currentQuantity} {equipment.unit}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedEquipment && (
                  <p className="text-sm text-muted-foreground">
                    Selected: {selectedEquipment.name} ·{' '}
                    {selectedEquipment.category || '—'} ·{' '}
                    {selectedEquipment.currentQuantity} {selectedEquipment.unit}
                  </p>
                )}
                {errors.equipmentId && (
                  <p className="text-sm text-destructive">
                    {errors.equipmentId.message}
                  </p>
                )}
                {equipmentQuery.isError && (
                  <p className="text-sm text-destructive">
                    Could not load equipment. Please retry.
                  </p>
                )}
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="breakage-student"
                label="Student name"
                maxLength={255}
                error={errors.studentName?.message}
                registration={register('studentName')}
              />
              <FormField
                id="breakage-class"
                label="Student class"
                placeholder="e.g. Form 3B"
                maxLength={50}
                error={errors.studentClass?.message}
                registration={register('studentClass')}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="breakage-quantity"
                label={
                  selectedChemical
                    ? `Quantity (${selectedChemical.unit})`
                    : selectedEquipment
                      ? `Quantity (${selectedEquipment.unit})`
                      : 'Quantity'
                }
                type="number"
                min={1}
                max={
                  selectedChemical?.currentQuantity ??
                  selectedEquipment?.currentQuantity
                }
                step={1}
                error={
                  exceedsStock
                    ? `Only ${selectedChemical?.currentQuantity} ${selectedChemical?.unit} available.`
                    : exceedsEquipmentStock
                      ? `Only ${selectedEquipment?.currentQuantity} ${selectedEquipment?.unit} available.`
                      : errors.quantity?.message
                }
                registration={register('quantity', { valueAsNumber: true })}
              />
              <FormField
                id="breakage-penalty"
                label="Penalty amount (TZS)"
                type="number"
                min={0}
                step="0.01"
                error={errors.penaltyAmount?.message}
                registration={register('penaltyAmount', { valueAsNumber: true })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="breakage-notes">Notes (optional)</Label>
              <Textarea id="breakage-notes" rows={3} {...register('notes')} />
              {errors.notes && (
                <p className="text-sm text-destructive">
                  {errors.notes.message}
                </p>
              )}
            </div>
          </div>
          <DialogFooter className="shrink-0 border-t p-4 sm:p-6">
            <Button
              type="button"
              variant="outline"
              disabled={mutation.isPending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                mutation.isPending || exceedsStock || exceedsEquipmentStock
              }
            >
              {mutation.isPending ? 'Saving…' : 'Log breakage'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
