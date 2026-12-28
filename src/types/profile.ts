import type { AuthUser } from './user'

export interface ProfileUser
  extends Omit<AuthUser, 'fullName' | 'schoolId'> {
  full_name: string
  phone: string | null
  status: 'active' | 'pending' | 'inactive'
  email_verified: boolean
  last_login_at: string | null
  created_at: string
}

export interface ProfileSchool {
  id: string
  school_code: string
  name: string
  region: string | null
  district: string | null
  subscription_status: string
  license_expiry_date: string | null
}

export interface ProfileMe {
  user: ProfileUser
  school: ProfileSchool | null
}

export interface UpdateProfileRequest {
  full_name?: string
  phone?: string
}

export interface ChangePasswordRequest {
  current_password: string
  new_password: string
}
