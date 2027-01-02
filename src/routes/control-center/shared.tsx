import { Copy, RefreshCw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ComputedSubscriptionState, UserStatus } from "@/lib/control-center-api";

export function PageHeading({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function StatusBadge({ status }: { status: ComputedSubscriptionState | UserStatus | string }) {
  const tone =
    status === "active"
      ? "border-success/30 bg-success-soft text-success-soft-foreground"
      : status === "expiring_soon" || status === "pending" || status === "expired"
        ? "border-warning/30 bg-warning-soft text-warning-soft-foreground"
        : status === "inactive"
          ? "border-border bg-muted text-muted-foreground"
          : "border-destructive/30 bg-destructive-soft text-destructive-soft-foreground";
  return (
    <Badge variant="outline" className={`capitalize ${tone}`}>
      {status.replaceAll("_", " ")}
    </Badge>
  );
}

export function QueryError({
  message,
  retry,
}: {
  message: string;
  retry: () => void;
}) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm">
      <p>{message}</p>
      <Button variant="outline" size="sm" onClick={retry}>
        <RefreshCw /> Retry
      </Button>
    </div>
  );
}

export function OneTimePasswordDialog({
  password,
  open,
  onOpenChange,
}: {
  password?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setCopied(false);
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{password ? "Temporary password" : "Password reset requested"}</DialogTitle>
          <DialogDescription>
            {password
              ? "This password is shown only once. Share it securely with the user."
              : "The backend did not return a temporary password. Use the established password reset flow."}
          </DialogDescription>
        </DialogHeader>
        {password && (
          <div className="flex items-center gap-2 rounded-md border bg-surface-2 p-3">
            <code className="min-w-0 flex-1 break-all text-sm">{password}</code>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                void navigator.clipboard.writeText(password).then(
                  () => {
                    setCopied(true);
                    toast.success("Temporary password copied");
                  },
                  () => toast.error("Could not copy the temporary password."),
                );
              }}
            >
              <Copy /> {copied ? "Copied" : "Copy"}
            </Button>
          </div>
        )}
        <DialogFooter>
          <Button onClick={() => onOpenChange(false)}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
