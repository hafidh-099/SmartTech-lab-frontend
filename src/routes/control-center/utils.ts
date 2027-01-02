import { toast } from "sonner";
import type { ComputedSubscriptionState, School } from "@/lib/control-center-api";

export function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

export function daysRemaining(value: string | null | undefined) {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return Math.ceil((parsed.getTime() - Date.now()) / 86_400_000);
}

export function schoolSubscriptionState(school: Pick<School, "subscriptionStatus" | "computedState" | "daysRemaining" | "licenseExpiryDate">): ComputedSubscriptionState {
  if (school.computedState) return school.computedState;
  if (school.subscriptionStatus !== "active") return school.subscriptionStatus;
  const days = school.daysRemaining ?? daysRemaining(school.licenseExpiryDate);
  if (days !== null && days < 0) return "expired";
  if (days !== null && days <= 30) return "expiring_soon";
  return "active";
}

export function apiErrorMessage(error: unknown) {
  const typed = error as { message?: string; status?: number };
  if (typed.status && typed.status >= 500) return "The server could not complete the request. Please try again.";
  return typed.message || "Something went wrong. Please try again.";
}

export async function copyValue(value: string, label: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(`${label} copied`);
  } catch {
    toast.error(`Could not copy ${label.toLowerCase()}.`);
  }
}
