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
  useAdjustEquipmentQuantity,
  type Equipment,
} from '@/hooks/queries/use-equipment'

const schema = z.object({
  action: z.enum(['in', 'out', 'adjust', 'restock']),
  quantity: z.number().min(0, 'Quantity cannot be negative'),
  reason: z.string().max(255),
})

type Values = z.infer<typeof schema>

export function AdjustQuantityDialog({
  open,
  onOpenChange,
  equipment,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  equipment: Equipment
}) {
  const mutation = useAdjustEquipmentQuantity(equipment.id)
  const { register, handleSubmit, reset, setValue, watch, formState } =
    useForm<Values>({
      resolver: zodResolver(schema),
      defaultValues: { action: 'in', quantity: 0, reason: '' },
    })

  function onSubmit(values: Values) {
    mutation.mutate(
      {
        action: values.action,
        quantity: values.quantity,
        reason: values.reason.trim() || undefined,
        referenceType: 'manual',
      },
      { onSuccess: () => onOpenChange(false) },
    )
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!mutation.isPending) {
          if (nextOpen) reset()
          onOpenChange(nextOpen)
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Adjust quantity</DialogTitle>
          <DialogDescription>
            Change the stock count for {equipment.name}.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label>Action</Label>
            <Select
              value={watch('action')}
              onValueChange={(value) =>
                setValue(
                  'action',
                  value as 'in' | 'out' | 'adjust' | 'restock',
                  { shouldValidate: true },
                )
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="in">In</SelectItem>
                <SelectItem value="out">Out</SelectItem>
                <SelectItem value="adjust">Set quantity</SelectItem>
                <SelectItem value="restock">Restock</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <FormField
            id="equipment-adjust-quantity"
            label={`Quantity (${equipment.unit})`}
            type="number"
            min={0}
            step="0.001"
            error={formState.errors.quantity?.message}
            registration={register('quantity', { valueAsNumber: true })}
          />
          <FormField
            id="equipment-adjust-reason"
            label="Reason (optional)"
            maxLength={255}
            error={formState.errors.reason?.message}
            registration={register('reason')}
          />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Saving…' : 'Adjust quantity'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
