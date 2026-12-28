import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type {
  TeacherDashboardChemical,
  TeacherDashboardEquipment,
  TeacherDashboardInventory,
} from '@/types/teacher'

export function useTeacherDashboardChemicals() {
  return useQuery({
    queryKey: ['teacher', 'dashboard', 'chemicals'],
    queryFn: async () => {
      const response = await api.get<
        TeacherDashboardInventory<TeacherDashboardChemical>
      >('/teacher/dashboard/chemicals')
      return response.data
    },
  })
}

export function useTeacherDashboardEquipment() {
  return useQuery({
    queryKey: ['teacher', 'dashboard', 'equipment'],
    queryFn: async () => {
      const response = await api.get<
        TeacherDashboardInventory<TeacherDashboardEquipment>
      >('/teacher/dashboard/equipment')
      return response.data
    },
  })
}
