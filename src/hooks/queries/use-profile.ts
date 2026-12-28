import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  changePassword,
  getProfileMe,
  updateProfileMe,
} from '@/lib/profile-api'
import { useAuthStore } from '@/stores/auth.store'
import { isApiError } from '@/types/api'
import type {
  ChangePasswordRequest,
  UpdateProfileRequest,
} from '@/types/profile'

export const profileQueryKey = ['profile', 'me'] as const

export function useProfileMe() {
  return useQuery({
    queryKey: profileQueryKey,
    queryFn: getProfileMe,
  })
}

export function useUpdateProfileMe() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: UpdateProfileRequest) => updateProfileMe(body),
    onSuccess: async (profile) => {
      useAuthStore.getState().updateFullName(profile.user.full_name)
      queryClient.setQueryData(profileQueryKey, profile)
      await queryClient.invalidateQueries({ queryKey: profileQueryKey })
      toast.success('Profile updated')
    },
    onError: (error: unknown) => {
      toast.error(
        isApiError(error) ? error.message : 'Could not update profile',
      )
    },
  })
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (body: ChangePasswordRequest) => changePassword(body),
    onSuccess: () => toast.success('Password updated'),
  })
}
