import { api } from '@/lib/api'
import type {
  ChangePasswordRequest,
  ProfileMe,
  UpdateProfileRequest,
} from '@/types/profile'
import type { MessageResponse } from '@/types/auth'

export async function getProfileMe(): Promise<ProfileMe> {
  const response = await api.get<ProfileMe>('/profile/me')
  return response.data
}

export async function updateProfileMe(
  body: UpdateProfileRequest,
): Promise<ProfileMe> {
  const response = await api.patch<ProfileMe>('/profile/me', body)
  return response.data
}

export async function changePassword(
  body: ChangePasswordRequest,
): Promise<MessageResponse> {
  const response = await api.post<MessageResponse>(
    '/profile/change-password',
    body,
  )
  return response.data
}
