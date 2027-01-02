import { api } from "@/lib/api";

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

export const controlCenterApi = {
  overview: () => api.get("/control-center/overview"),
  auditLogs: (params: Record<string, string | number | undefined>) =>
    api.get("/control-center/audit-logs", { params }),
  schools: (params: Record<string, string | number | undefined>) =>
    api.get("/control-center/schools", { params }),
  school: (id: string) => api.get(`/control-center/schools/${encodeURIComponent(id)}`),
  createSchool: (payload: Record<string, unknown>) =>
    api.post("/control-center/schools", payload),
  updateSchool: (id: string, payload: Record<string, unknown>) =>
    api.patch(`/control-center/schools/${encodeURIComponent(id)}`, payload),
  updateSubscription: (id: string, payload: Record<string, unknown>) =>
    api.patch(`/control-center/schools/${encodeURIComponent(id)}/subscription`, payload),
  lockSchool: (id: string) =>
    api.post(`/control-center/schools/${encodeURIComponent(id)}/lock`),
  unlockSchool: (id: string) =>
    api.post(`/control-center/schools/${encodeURIComponent(id)}/unlock`),
  deactivateSchool: (id: string) =>
    api.delete(`/control-center/schools/${encodeURIComponent(id)}`),
  deans: (params: Record<string, string | number | undefined>) =>
    api.get("/control-center/deans", { params }),
  createDean: (schoolId: string, payload: Record<string, unknown>) =>
    api.post(`/control-center/schools/${encodeURIComponent(schoolId)}/dean`, payload),
  updateDean: (id: string, payload: Record<string, unknown>) =>
    api.patch(`/control-center/deans/${encodeURIComponent(id)}`, payload),
  updateDeanStatus: (id: string, status: string) =>
    api.patch(`/control-center/deans/${encodeURIComponent(id)}/status`, { status }),
  resetDeanPassword: (id: string) =>
    api.post(`/control-center/deans/${encodeURIComponent(id)}/reset-password`),
  deactivateDean: (id: string) =>
    api.delete(`/control-center/deans/${encodeURIComponent(id)}`),
  users: (params: Record<string, string | number | undefined>) =>
    api.get("/control-center/users", { params }),
  updateUserStatus: (id: string, status: string) =>
    api.patch(`/control-center/users/${encodeURIComponent(id)}/status`, { status }),
  resetUserPassword: (id: string) =>
    api.post(`/control-center/users/${encodeURIComponent(id)}/reset-password`),
  subscriptions: (params: Record<string, string | number | undefined>) =>
    api.get("/control-center/subscriptions", { params }),
  subscriptionSummary: () =>
    api.get("/control-center/subscriptions/summary"),
};
