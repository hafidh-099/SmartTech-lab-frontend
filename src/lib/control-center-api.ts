import { api } from "@/lib/api";

export type SubscriptionStatus = "active" | "expired" | "locked";
export type ComputedSubscriptionState = SubscriptionStatus | "expiring_soon";
export type UserStatus = "active" | "pending" | "inactive";
export type UserRole = "dean" | "technician" | "teacher" | "super_admin";

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PageResponse<T> {
  data: T[];
  meta: PageMeta;
}

export interface School {
  id: string;
  name: string;
  schoolCode: string;
  region: string | null;
  district: string | null;
  email: string;
  phone: string | null;
  subscriptionStatus: SubscriptionStatus;
  licenseExpiryDate: string | null;
  isActive: boolean;
  computedState?: ComputedSubscriptionState;
  daysRemaining?: number | null;
  dean?: ControlCenterUser | null;
  counts?: { users: number; chemicals: number; equipment: number; bookings: number };
  subscription?: School;
  staffSummary?: {
    total: number;
    deans: number;
    technicians: number;
    teachers: number;
    chemicals: number;
    equipment: number;
    bookings: number;
  };
  recentAuditLogs?: AuditLog[];
}

export interface ControlCenterUser {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  status: UserStatus;
  lastLoginAt: string | null;
  schoolId: string | null;
  school?: { id: string; name: string; region?: string; code?: string };
}

export interface AuditLog {
  id: string;
  schoolId: string | null;
  userId: string | null;
  action: string;
  entity: string;
  entityId: string;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
  user: { id: string; fullName: string; email: string } | null;
  school: { id: string; name: string } | null;
}

export interface Overview {
  totals: {
    schools: { active: number; expired: number; locked: number };
    users: {
      byRole: { dean: number; technician: number; teacher: number };
      byStatus: { active: number; pending: number; inactive: number };
    };
    chemicals: number;
    equipment: number;
    breakages: { unpaid: number; paid: number; waived: number };
    bookings: { pending: number; approved: number; rejected: number; completed: number; cancelled: number };
    invitations: { active: number; expired: number };
  };
  recentActivity: AuditLog[];
  expiringSubscriptions: School[];
  lockedOrExpiredSchools: number;
}

export interface ResetPasswordResult {
  message: string;
  temporaryPassword?: string;
}

export interface SubscriptionSummary {
  counts: { active: number; expired: number; locked: number; expiringSoon: number };
  expiringSoon: School[];
}

export type ListParams = Record<string, string | number | undefined>;

export const controlCenterApi = {
  overview: () => api.get<Overview>("/control-center/overview"),
  auditLogs: (params: ListParams) =>
    api.get<PageResponse<AuditLog>>("/control-center/audit-logs", { params }),
  schools: (params: ListParams) =>
    api.get<PageResponse<School>>("/control-center/schools", { params }),
  school: (id: string) => api.get<School>(`/control-center/schools/${encodeURIComponent(id)}`),
  createSchool: (payload: Record<string, unknown>) =>
    api.post<{ school: School; dean: ControlCenterUser | null; temporaryPassword?: string }>("/control-center/schools", payload),
  updateSchool: (id: string, payload: Record<string, unknown>) =>
    api.patch<School>(`/control-center/schools/${encodeURIComponent(id)}`, payload),
  updateSubscription: (id: string, payload: Record<string, unknown>) =>
    api.patch<School>(`/control-center/schools/${encodeURIComponent(id)}/subscription`, payload),
  lockSchool: (id: string) =>
    api.post<School>(`/control-center/schools/${encodeURIComponent(id)}/lock`),
  unlockSchool: (id: string) =>
    api.post<School>(`/control-center/schools/${encodeURIComponent(id)}/unlock`),
  deactivateSchool: (id: string) =>
    api.delete<{ message: string }>(`/control-center/schools/${encodeURIComponent(id)}`),
  deans: (params: ListParams) =>
    api.get<PageResponse<ControlCenterUser>>("/control-center/deans", { params }),
  createDean: (schoolId: string, payload: Record<string, unknown>) =>
    api.post<{ dean: ControlCenterUser; temporaryPassword?: string }>(`/control-center/schools/${encodeURIComponent(schoolId)}/dean`, payload),
  updateDean: (id: string, payload: Record<string, unknown>) =>
    api.patch<ControlCenterUser>(`/control-center/deans/${encodeURIComponent(id)}`, payload),
  updateDeanStatus: (id: string, status: UserStatus) =>
    api.patch<ControlCenterUser>(`/control-center/deans/${encodeURIComponent(id)}/status`, { status }),
  resetDeanPassword: (id: string) =>
    api.post<ResetPasswordResult>(`/control-center/deans/${encodeURIComponent(id)}/reset-password`),
  deactivateDean: (id: string) =>
    api.delete<{ message: string }>(`/control-center/deans/${encodeURIComponent(id)}`),
  users: (params: ListParams) =>
    api.get<PageResponse<ControlCenterUser>>("/control-center/users", { params }),
  updateUserStatus: (id: string, status: UserStatus) =>
    api.patch<ControlCenterUser>(`/control-center/users/${encodeURIComponent(id)}/status`, { status }),
  resetUserPassword: (id: string) =>
    api.post<ResetPasswordResult>(`/control-center/users/${encodeURIComponent(id)}/reset-password`),
  subscriptions: (params: ListParams) =>
    api.get<PageResponse<School>>("/control-center/subscriptions", { params }),
  subscriptionSummary: () =>
    api.get<SubscriptionSummary>("/control-center/subscriptions/summary"),
};
