import { useEffect } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { CalendarDays, Copy, KeyRound } from 'lucide-react'
import { toast } from 'sonner'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { PageHeader } from '@/components/shared/page-header'
import {
  useChangePassword,
  useProfileMe,
  useUpdateProfileMe,
} from '@/hooks/queries/use-profile'
import { formatDate, formatDateTime } from '@/lib/date'
import { isApiError } from '@/types/api'
import type { ProfileMe, ProfileUser } from '@/types/profile'

const personalInfoSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(120, 'Full name must be at most 120 characters'),
  phone: z.string().max(20, 'Phone must be at most 20 characters'),
})

const passwordSchema = z
  .object({
    current_password: z.string().min(1, 'Enter your current password'),
    new_password: z
      .string()
      .min(8, 'Use at least 8 characters')
      .max(72, 'Password must be at most 72 characters')
      .regex(/[A-Za-z]/, 'Include at least one letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirm_new_password: z.string().min(1, 'Confirm your new password'),
  })
  .superRefine((values, context) => {
    if (values.new_password === values.current_password) {
      context.addIssue({
        code: 'custom',
        path: ['new_password'],
        message: 'New password must be different from your current password',
      })
    }
    if (values.new_password !== values.confirm_new_password) {
      context.addIssue({
        code: 'custom',
        path: ['confirm_new_password'],
        message: 'Passwords do not match',
      })
    }
  })

type PersonalInfoValues = z.infer<typeof personalInfoSchema>
type PasswordValues = z.infer<typeof passwordSchema>

function initials(fullName: string): string {
  return fullName
    .trim()
    .split(/\s+/)
    .map((part) => part[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

function roleLabel(role: string): string {
  return role.replaceAll('_', ' ')
}

function statusVariant(
  status: ProfileUser['status'],
): 'default' | 'secondary' | 'destructive' {
  if (status === 'active') return 'default'
  if (status === 'inactive') return 'destructive'
  return 'secondary'
}

function ProfileLoading() {
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-4">
        <Skeleton className="h-64" />
        <Skeleton className="h-48" />
      </div>
      <div className="space-y-4 lg:col-span-2">
        <Skeleton className="h-72" />
        <Skeleton className="h-64" />
      </div>
    </div>
  )
}

function AccountOverview({ profile }: { profile: ProfileMe }) {
  const { user, school } = profile

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Account overview</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center gap-4">
            <Avatar className="h-14 w-14">
              <AvatarFallback className="text-lg">
                {initials(user.full_name)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate font-semibold">{user.full_name}</p>
              <p className="break-all text-sm text-muted-foreground">
                {user.email}
              </p>
              <Badge variant="outline" className="mt-2 capitalize">
                {roleLabel(user.role)}
              </Badge>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant={statusVariant(user.status)} className="capitalize">
              {user.status}
            </Badge>
            <Badge variant={user.email_verified ? 'default' : 'secondary'}>
              {user.email_verified ? 'Email verified' : 'Email not verified'}
            </Badge>
          </div>
          <dl className="space-y-3 border-t pt-4 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="inline-flex items-center gap-2 text-muted-foreground">
                <CalendarDays className="h-4 w-4" aria-hidden="true" />
                Member since
              </dt>
              <dd className="text-right">{formatDate(user.created_at)}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Last login</dt>
              <dd className="text-right">
                {user.last_login_at
                  ? formatDateTime(user.last_login_at)
                  : '—'}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{school ? 'School' : 'School assignment'}</CardTitle>
        </CardHeader>
        <CardContent>
          {school ? (
            <div className="space-y-4 text-sm">
              <div>
                <p className="font-medium">{school.name}</p>
                <div className="mt-1 flex items-center gap-2">
                  <span className="text-muted-foreground">Code</span>
                  <code className="rounded bg-muted px-2 py-1">
                    {school.school_code}
                  </code>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    aria-label="Copy school code"
                    onClick={() => {
                      if (!navigator.clipboard?.writeText) {
                        toast.error('Clipboard access is unavailable')
                        return
                      }
                      void navigator.clipboard
                        .writeText(school.school_code)
                        .then(() => toast.success('School code copied'))
                        .catch(() => toast.error('Could not copy school code'))
                    }}
                  >
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
              <dl className="space-y-3 border-t pt-4">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Region</dt>
                  <dd className="text-right">{school.region || '—'}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">District</dt>
                  <dd className="text-right">{school.district || '—'}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Subscription</dt>
                  <dd>
                    <Badge variant="outline" className="capitalize">
                      {school.subscription_status.replaceAll('_', ' ')}
                    </Badge>
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">License expiry</dt>
                  <dd className="text-right">
                    {school.license_expiry_date
                      ? formatDate(school.license_expiry_date)
                      : '—'}
                  </dd>
                </div>
              </dl>
            </div>
          ) : user.role === 'super_admin' ? (
            <p className="text-sm text-muted-foreground">
              System Administrator — no school assigned
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              No school details are available.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export default function ProfilePage() {
  const profileQuery = useProfileMe()
  const updateProfile = useUpdateProfileMe()
  const changePasswordMutation = useChangePassword()
  const {
    register: registerPersonal,
    handleSubmit: handlePersonalSubmit,
    reset: resetPersonal,
    formState: { errors: personalErrors, isDirty },
  } = useForm<PersonalInfoValues>({
    resolver: zodResolver(personalInfoSchema),
    defaultValues: { full_name: '', phone: '' },
  })
  const {
    register: registerPassword,
    handleSubmit: handlePasswordSubmit,
    reset: resetPassword,
    setError: setPasswordError,
    formState: { errors: passwordErrors },
  } = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      current_password: '',
      new_password: '',
      confirm_new_password: '',
    },
  })

  useEffect(() => {
    if (!profileQuery.data) return
    resetPersonal({
      full_name: profileQuery.data.user.full_name,
      phone: profileQuery.data.user.phone ?? '',
    })
  }, [profileQuery.data, resetPersonal])

  const onPersonalSubmit = (values: PersonalInfoValues) => {
    updateProfile.mutate(
      {
        full_name: values.full_name.trim(),
        phone: values.phone.trim(),
      },
      {
        onSuccess: (profile) => {
          resetPersonal({
            full_name: profile.user.full_name,
            phone: profile.user.phone ?? '',
          })
        },
      },
    )
  }

  const onPasswordSubmit = (values: PasswordValues) => {
    changePasswordMutation.mutate(
      {
        current_password: values.current_password,
        new_password: values.new_password,
      },
      {
        onSuccess: () => resetPassword(),
        onError: (error: unknown) => {
          if (
            isApiError(error) &&
            error.status === 400 &&
            error.message.toLowerCase().includes('current password')
          ) {
            setPasswordError(
              'current_password',
              { message: error.message },
              { shouldFocus: true },
            )
            return
          }
          toast.error(
            isApiError(error) ? error.message : 'Could not update password',
          )
        },
      },
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile"
        description="Manage your account details and security."
      />
      {profileQuery.isLoading ? (
        <ProfileLoading />
      ) : profileQuery.isError || !profileQuery.data ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-6">
          <p className="font-medium">Could not load your profile</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {profileQuery.error?.message ?? 'Profile data is unavailable.'}
          </p>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => void profileQuery.refetch()}
          >
            Try again
          </Button>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-1">
            <AccountOverview profile={profileQuery.data} />
          </div>
          <div className="space-y-6 lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Personal information</CardTitle>
                <CardDescription>
                  Update the name and phone number on your account.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={handlePersonalSubmit(onPersonalSubmit)}
                  className="space-y-4"
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="profile-full-name">Full name</Label>
                      <Input
                        id="profile-full-name"
                        autoComplete="name"
                        aria-invalid={Boolean(personalErrors.full_name)}
                        {...registerPersonal('full_name')}
                      />
                      {personalErrors.full_name?.message && (
                        <p className="text-sm text-destructive">
                          {personalErrors.full_name.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="profile-phone">Phone</Label>
                      <Input
                        id="profile-phone"
                        type="tel"
                        autoComplete="tel"
                        maxLength={20}
                        aria-invalid={Boolean(personalErrors.phone)}
                        {...registerPersonal('phone')}
                      />
                      {personalErrors.phone?.message && (
                        <p className="text-sm text-destructive">
                          {personalErrors.phone.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="profile-email">Email</Label>
                      <Input
                        id="profile-email"
                        type="email"
                        value={profileQuery.data.user.email}
                        disabled
                      />
                      <p className="text-xs text-muted-foreground">
                        Email cannot be changed
                      </p>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="profile-role">Role</Label>
                      <Input
                        id="profile-role"
                        value={roleLabel(profileQuery.data.user.role)}
                        disabled
                        className="capitalize"
                      />
                    </div>
                  </div>
                  <Button
                    type="submit"
                    disabled={!isDirty || updateProfile.isPending}
                  >
                    {updateProfile.isPending ? 'Saving…' : 'Save changes'}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <KeyRound className="h-5 w-5" aria-hidden="true" />
                  Change password
                </CardTitle>
                <CardDescription>
                  Enter your current password to set a new one.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={handlePasswordSubmit(onPasswordSubmit)}
                  className="space-y-4"
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="profile-current-password">
                        Current password
                      </Label>
                      <Input
                        id="profile-current-password"
                        type="password"
                        autoComplete="current-password"
                        aria-invalid={Boolean(passwordErrors.current_password)}
                        {...registerPassword('current_password')}
                      />
                      {passwordErrors.current_password?.message && (
                        <p className="text-sm text-destructive">
                          {passwordErrors.current_password.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="profile-new-password">
                        New password
                      </Label>
                      <Input
                        id="profile-new-password"
                        type="password"
                        autoComplete="new-password"
                        aria-invalid={Boolean(passwordErrors.new_password)}
                        {...registerPassword('new_password')}
                      />
                      {passwordErrors.new_password?.message && (
                        <p className="text-sm text-destructive">
                          {passwordErrors.new_password.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="profile-confirm-password">
                        Confirm new password
                      </Label>
                      <Input
                        id="profile-confirm-password"
                        type="password"
                        autoComplete="new-password"
                        aria-invalid={Boolean(
                          passwordErrors.confirm_new_password,
                        )}
                        {...registerPassword('confirm_new_password')}
                      />
                      {passwordErrors.confirm_new_password?.message && (
                        <p className="text-sm text-destructive">
                          {passwordErrors.confirm_new_password.message}
                        </p>
                      )}
                    </div>
                  </div>
                  <Button
                    type="submit"
                    disabled={changePasswordMutation.isPending}
                  >
                    {changePasswordMutation.isPending
                      ? 'Updating…'
                      : 'Update password'}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  )
}
