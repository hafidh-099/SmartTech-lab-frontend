import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, LockKeyhole, Pencil, UnlockKeyhole } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { controlCenterApi, type ResetPasswordResult, type UserStatus } from "@/lib/control-center-api";
import { OneTimePasswordDialog, PageHeading, QueryError, StatusBadge } from "./shared";
import { apiErrorMessage, formatDate } from "./utils";
import { DeanFormDialog, SchoolFormDialog, SubscriptionFormDialog } from "./dialogs";

type ConfirmState = { title: string; description: string; label: string; run: () => void; destructive?: boolean } | null;
type Action = { kind: "school"; payload: Record<string, unknown> } | { kind: "subscription"; payload: Record<string, unknown> } | { kind: "lock" | "unlock" | "deactivate" | "reset" } | { kind: "deanStatus"; status: UserStatus } | { kind: "deanEdit" | "deanCreate"; payload: Record<string, unknown> };
type MutationResult =
  | { kind: "deactivate"; data: { message: string } }
  | { kind: "reset"; data: ResetPasswordResult }
  | { kind: "deanCreate"; data: { dean: { id: string }; temporaryPassword?: string } }
  | { kind: "updated" };

export default function ControlCenterSchoolDetail() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [editSchool, setEditSchool] = useState(false);
  const [editSubscription, setEditSubscription] = useState(false);
  const [editDean, setEditDean] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [password, setPassword] = useState<string>();
  const [passwordOpen, setPasswordOpen] = useState(false);
  const query = useQuery({
    queryKey: ["cc", "school", id],
    queryFn: async () => (await controlCenterApi.school(id)).data,
    enabled: Boolean(id),
  });
  const mutation = useMutation<MutationResult, unknown, Action>({
    mutationFn: async (action: Action) => {
      switch (action.kind) {
        case "school":
          await controlCenterApi.updateSchool(id, action.payload);
          return { kind: "updated" };
        case "subscription":
          await controlCenterApi.updateSubscription(id, action.payload);
          return { kind: "updated" };
        case "lock":
          await controlCenterApi.lockSchool(id);
          return { kind: "updated" };
        case "unlock":
          await controlCenterApi.unlockSchool(id);
          return { kind: "updated" };
        case "deactivate":
          return { kind: "deactivate", data: (await controlCenterApi.deactivateSchool(id)).data };
        case "deanStatus":
          await controlCenterApi.updateDeanStatus(query.data!.dean!.id, action.status);
          return { kind: "updated" };
        case "deanEdit":
          await controlCenterApi.updateDean(query.data!.dean!.id, action.payload);
          return { kind: "updated" };
        case "deanCreate":
          return { kind: "deanCreate", data: (await controlCenterApi.createDean(id, action.payload)).data };
        case "reset":
          return { kind: "reset", data: (await controlCenterApi.resetDeanPassword(query.data!.dean!.id)).data };
      }
    },
    onSuccess: (output) => {
      void queryClient.invalidateQueries({ queryKey: ["cc"] });
      if (output.kind === "reset") {
        setPassword(output.data.temporaryPassword);
        setPasswordOpen(true);
        toast.success(output.data.message);
      } else {
        toast.success(output.kind === "deactivate" ? output.data.message : output.kind === "deanCreate" ? "Dean created. Account setup instructions will be sent by email." : "School information updated.");
        if (output.kind === "deactivate") navigate("/control-center/schools");
      }
      setConfirm(null);
      setEditSchool(false);
      setEditSubscription(false);
      setEditDean(false);
    },
    onError: (error) => toast.error(apiErrorMessage(error)),
  });
  const school = query.data;
  const dean = school?.dean;

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" className="-ml-3"><Link to="/control-center/schools"><ArrowLeft /> Back to schools</Link></Button>
      {query.isError && <QueryError message={apiErrorMessage(query.error)} retry={() => void query.refetch()} />}
      {query.isLoading && <div className="space-y-4"><Skeleton className="h-16 rounded-xl" /><div className="grid gap-4 lg:grid-cols-3"><Skeleton className="h-56 rounded-xl lg:col-span-2" /><Skeleton className="h-56 rounded-xl" /><Skeleton className="h-36 rounded-xl lg:col-span-3" /></div></div>}
      {school && <>
        <PageHeading title={school.name} description={`${school.schoolCode} · ${school.region ?? "Region not set"}${school.district ? ` / ${school.district}` : ""}`} action={<Button variant="outline" onClick={() => setEditSchool(true)}><Pencil /> Edit school</Button>} />
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2"><CardHeader><CardTitle>School information</CardTitle></CardHeader><CardContent className="grid gap-4 text-sm sm:grid-cols-2">
            <div><p className="text-muted-foreground">Email</p><p>{school.email}</p></div><div><p className="text-muted-foreground">Phone</p><p>{school.phone || "—"}</p></div>
            <div><p className="text-muted-foreground">Region / district</p><p>{[school.region, school.district].filter(Boolean).join(" / ") || "—"}</p></div><div><p className="text-muted-foreground">School status</p><StatusBadge status={school.isActive ? "active" : "inactive"} /></div>
            <div className="sm:col-span-2 flex flex-wrap gap-2 pt-2">
              <Button variant="destructive" onClick={() => setConfirm({ title: "Deactivate school?", description: "The school and its users will be disabled; data will be retained.", label: "Deactivate school", destructive: true, run: () => mutation.mutate({ kind: "deactivate" }) })}>Deactivate school</Button>
            </div>
          </CardContent></Card>
          <Card><CardHeader><CardTitle>Subscription</CardTitle></CardHeader><CardContent className="space-y-4">
            <StatusBadge status={school.subscription?.computedState ?? school.computedState ?? school.subscriptionStatus} />
            <div className="text-sm"><p className="text-muted-foreground">License expiry</p><p>{formatDate(school.licenseExpiryDate)}</p><p className="mt-1 text-muted-foreground">{school.subscription?.daysRemaining === null || school.subscription?.daysRemaining === undefined ? "No expiry date" : `${school.subscription.daysRemaining} days remaining`}</p></div>
            <div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => setEditSubscription(true)}>Edit subscription</Button>
              {school.subscriptionStatus === "locked" ? <Button size="sm" variant="outline" onClick={() => setConfirm({ title: "Unlock school?", description: "This restores the school's subscription to active.", label: "Unlock", run: () => mutation.mutate({ kind: "unlock" }) })}><UnlockKeyhole /> Unlock</Button> : <Button size="sm" variant="outline" onClick={() => setConfirm({ title: "Lock school?", description: "Users in this school will not be able to sign in.", label: "Lock", destructive: true, run: () => mutation.mutate({ kind: "lock" }) })}><LockKeyhole /> Lock</Button>}
            </div>
            <p className="text-xs text-muted-foreground">Dean status changes automatically synchronize the school's subscription.</p>
          </CardContent></Card>
        </div>
        <Card><CardHeader><CardTitle>Dean</CardTitle></CardHeader><CardContent>
          {dean ? <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div><p className="font-medium">{dean.fullName}</p><p className="text-sm text-muted-foreground">{dean.email}{dean.phone ? ` · ${dean.phone}` : ""}</p><div className="mt-2"><StatusBadge status={dean.status} /></div></div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => setEditDean(true)}>Edit dean</Button>
              <Button size="sm" variant="outline" onClick={() => setConfirm({ title: "Reset dean password?", description: "A new temporary password may be shown once. Share it securely.", label: "Reset password", destructive: true, run: () => mutation.mutate({ kind: "reset" }) })}>Reset password</Button>
              <Button size="sm" variant={dean.status === "active" ? "destructive" : "default"} onClick={() => setConfirm({ title: dean.status === "active" ? "Deactivate dean?" : "Activate dean?", description: dean.status === "active" ? "The school's subscription will be locked." : "This activates the dean and school subscription.", label: dean.status === "active" ? "Deactivate" : "Activate", destructive: dean.status === "active", run: () => mutation.mutate({ kind: "deanStatus", status: dean.status === "active" ? "inactive" : "active" }) })}>{dean.status === "active" ? "Deactivate" : "Activate"}</Button>
            </div>
          </div> : <div className="flex items-center justify-between gap-4"><p className="text-sm text-muted-foreground">No dean is assigned to this school.</p><Button onClick={() => setEditDean(true)}>Create dean</Button></div>}
        </CardContent></Card>
        {school.staffSummary && <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries({ Users: school.staffSummary.total, Technicians: school.staffSummary.technicians, Teachers: school.staffSummary.teachers }).map(([label, value]) => <Card key={label}><CardContent className="p-5"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-semibold">{value}</p></CardContent></Card>)}
        </section>}
        <Card><CardHeader><CardTitle>Recent audit activity</CardTitle></CardHeader><CardContent>
          {!school.recentAuditLogs?.length ? <p className="text-sm text-muted-foreground">No school-specific audit events.</p> : <div className="space-y-3">{school.recentAuditLogs.map((log) => <div key={log.id} className="flex justify-between gap-4 border-b pb-3 last:border-0"><div><p className="text-sm font-medium">{log.action.replaceAll("_", " ")}</p><p className="text-xs text-muted-foreground">{log.user?.fullName ?? "System"} · {log.entity}</p></div><span className="text-xs text-muted-foreground">{formatDate(log.createdAt)}</span></div>)}</div>}
        </CardContent></Card>
      </>}
      <SchoolFormDialog key={`school-${school?.id ?? id}-${editSchool}`} open={editSchool} onOpenChange={setEditSchool} initial={school} busy={mutation.isPending} onSubmit={(payload) => mutation.mutate({ kind: "school", payload })} />
      <SubscriptionFormDialog key={`subscription-${school?.id ?? id}-${editSubscription}`} open={editSubscription} onOpenChange={setEditSubscription} school={school} busy={mutation.isPending} onSubmit={(payload) => mutation.mutate({ kind: "subscription", payload })} />
      <DeanFormDialog key={`dean-${dean?.id ?? id}-${editDean}`} open={editDean} onOpenChange={setEditDean} user={dean ?? undefined} busy={mutation.isPending} onSubmit={(payload) => mutation.mutate({ kind: dean ? "deanEdit" : "deanCreate", payload })} />
      <ConfirmDialog open={Boolean(confirm)} onOpenChange={(open) => { if (!open) setConfirm(null); }} title={confirm?.title ?? ""} description={confirm?.description ?? ""} confirmLabel={confirm?.label} variant={confirm?.destructive ? "destructive" : "default"} isPending={mutation.isPending} onConfirm={() => confirm?.run()} />
      <OneTimePasswordDialog password={password} open={passwordOpen} onOpenChange={(open) => { setPasswordOpen(open); if (!open) setPassword(undefined); }} />
    </div>
  );
}
