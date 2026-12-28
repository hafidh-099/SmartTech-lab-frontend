import type { Chemical } from '@/hooks/queries/use-chemicals'
import type { Equipment } from '@/hooks/queries/use-equipment'

export type TeacherDashboardChemical = Pick<
  Chemical,
  'id' | 'name' | 'formula' | 'unit' | 'status'
> & {
  current_quantity: number | string
  min_threshold: number | string
  expiry_date: string | null
}

export type TeacherDashboardEquipment = Pick<
  Equipment,
  'id' | 'name' | 'category' | 'unit' | 'status'
> & {
  serial_number: string | null
  current_quantity: number | string
  min_threshold: number | string
  next_service_date: string | null
}

export interface TeacherDashboardInventory<T> {
  data: T[]
  total: number
}
