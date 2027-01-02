import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Eye, LockKeyhole, Pencil, Plus, UnlockKeyhole } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataTable, type Column } from "@/components/shared/data-table";
import { Pagination } from "@/components/shared/pagination";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { controlCenterApi, type School, type SubscriptionStatus } from "@/lib/control-center-api";
import { PageHeading, QueryError, StatusBadge } from "./shared";
import { apiErrorMessage, copyValue, daysRemaining, schoolSubscriptionState } from "./utils";
import { SchoolFormDialog, SubscriptionFormDialog } from "./dialogs";

type ConfirmAction = { title: string; description: string; label: string; run: () => void; destructive?: boolean } | null;
type MutationInput =
  | { kind: "create"; payload: Record<string, unknown> }
  | { kind: "edit"; id: string; payload: Record<string, unknown> }
  | { kind: "subscription"; id: string; payload: Record<string, unknown> }
  | { kind: "lock" | "unlock" | "deactivate"; id: string };

export default function ControlCenterSchools() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<SubscriptionStatus | "all">("all");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<School | undefined>();
  const [subscription, setSubscription] = useState<School | undefined>();
  const [confirm, setConfirm] = useState<ConfirmAction>(null);
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["cc", "schools", { page, limit: 20, search, subscription_status: status === "all" ? undefined : status }],
    queryFn: async () => (await controlCenterApi.schools({ page, limit: 20, search: search || undefined, subscription_status: status === "all" ? undefined : status })).data,
  });
  const mutation = useMutation({
    mutationFn: async (input: MutationInput) => {
      switch (input.kind) {
        case "create": return (await controlCenterApi.createSchool(input.payload)).data;
        case "edit": return (await controlCenterApi.updateSchool(input.id, input.payload)).data;
        case "subscription": return (await controlCenterApi.updateSubscription(input.id, input.payload)).data;
        case "lock": return (await controlCenterApi.lockSchool(input.id)).data;
        case "unlock": return (await controlCenterApi.unlockSchool(input.id)).data;
        case "deactivate": return (await controlCenterApi.deactivateSchool(input.id)).data;
      }
    },
    onSuccess: (result, input) => {
      void queryClient.invalidateQueries({ queryKey: ["cc"] });
      toast.success(input.kind === "create" ? "School created." : input.kind === "deactivate" && "message" in result ? result.message : "School updated.");
      setCreateOpen(false);
      setEditing(undefined);
      setSubscription(undefined);
      setConfirm(null);
    },
    onError: (error) => toast.error(apiErrorMessage(error)),
  });
  const schools = query.data?.data ?? [];
  const columns: Column<School>[] = [
    { key: "school", header: "School", cell: (school) => <div><Link className="font-medium text-primary hover:underline" to={`/control-center/schools/${school.id}`}>{school.name}</Link><div className="flex items-center gap-1 text-xs text-muted-foreground">{school.schoolCode}<button aria-label={`Copy ${school.schoolCode}`} onClick={() => void copyValue(school.schoolCode, "School code")}><Copy className="h-3 w-3" /></button></div></div> },
    { key: "location", header: "Region / District", cell: (school) => <span>{[school.region, school.district].filter(Boolean).join(" / ") || "—"}</span> },
    { key: "dean", header: "Dean", cell: (school) => school.dean ? <div>{school.dean.fullName}<div className="text-xs text-muted-foreground">{school.dean.email}</div></div> : "—" },
    { key: "users", header: "Users", cell: (school) => school.counts?.users ?? 0 },
    { key: "subscription", header: "Subscription", cell: (school) => <div className="flex flex-wrap gap-1"><StatusBadge status={schoolSubscriptionState(school)} />{!school.isActive && <StatusBadge status="inactive" />}</div> },
    { key: "expiry", header: "License expiry", cell: (school) => {
      const days = school.daysRemaining ?? daysRemaining(school.licenseExpiryDate);
      return school.licenseExpiryDate ? <div>{new Date(school.licenseExpiryDate).toLocaleDateString()}{days !== null && days >= 0 && days <= 30 && <div className="text-xs text-warning-soft-foreground">Expiring soon · {days} days</div>}</div> : "—";
    } },
    { key: "actions", header: "Actions", cell: (school) => <div className="flex flex-wrap gap-1">
      <Button asChild size="sm" variant="ghost" aria-label="View school"><Link to={`/control-center/schools/${school.id}`}><Eye /></Link></Button>
      <Button size="sm" variant="ghost" aria-label="Edit school" onClick={() => setEditing(school)}><Pencil /></Button>
      <Button size="sm" variant="ghost" onClick={() => setSubscription(school)}>Subscription</Button>
      {school.subscriptionStatus === "locked" ? <Button size="sm" variant="ghost" aria-label="Unlock school" onClick={() => setConfirm({ title: "Unlock school?", description: "This restores the school's subscription to active.", label: "Unlock", run: () => mutation.mutate({ kind: "unlock", id: school.id }) })}><UnlockKeyhole /></Button> : <Button size="sm" variant="ghost" aria-label="Lock school" onClick={() => setConfirm({ title: "Lock school?", description: "Users in this school will not be able to sign in.", label: "Lock school", destructive: true, run: () => mutation.mutate({ kind: "lock", id: school.id }) })}><LockKeyhole /></Button>}
      <Button size="sm" variant="destructive" onClick={() => setConfirm({ title: "Deactivate school?", description: "This disables the school and its users. Existing data is retained.", label: "Deactivate", destructive: true, run: () => mutation.mutate({ kind: "deactivate", id: school.id }) })}>Deactivate</Button>
    </div> },
  ];

  return (
    <div className="space-y-6">
      <PageHeading title="Schools" description="Manage school records, dean access, and subscriptions." action={<Button onClick={() => setCreateOpen(true)}><Plus /> Create school</Button>} />
      <Card><CardContent className="flex flex-col gap-3 p-4 sm:flex-row">
        <Input aria-label="Search schools" placeholder="Search name, email or code…" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} className="sm:max-w-sm" />
        <Select value={status} onValueChange={(value) => { setStatus(value as SubscriptionStatus | "all"); setPage(1); }}><SelectTrigger className="sm:w-52"><SelectValue placeholder="Subscription" /></SelectTrigger><SelectContent><SelectItem value="all">All subscriptions</SelectItem><SelectItem value="active">Active</SelectItem><SelectItem value="expired">Expired</SelectItem><SelectItem value="locked">Locked</SelectItem></SelectContent></Select>
      </CardContent></Card>
      {query.isError && <QueryError message={apiErrorMessage(query.error)} retry={() => void query.refetch()} />}
      <DataTable data={schools} columns={columns} isLoading={query.isLoading} emptyMessage="No schools found." />
      {query.data?.meta && <Pagination page={page} totalPages={query.data.meta.totalPages} onPageChange={setPage} />}

      <SchoolFormDialog key={`create-${createOpen}`} open={createOpen} onOpenChange={setCreateOpen} allowDean busy={mutation.isPending} onSubmit={(values) => mutation.mutate({ kind: "create", payload: values })} />
      <SchoolFormDialog key={`edit-${editing?.id ?? "none"}-${Boolean(editing)}`} open={Boolean(editing)} onOpenChange={(open) => { if (!open) setEditing(undefined); }} initial={editing} busy={mutation.isPending} onSubmit={(values) => editing && mutation.mutate({ kind: "edit", id: editing.id, payload: values })} />
      <SubscriptionFormDialog key={`subscription-${subscription?.id ?? "none"}-${Boolean(subscription)}`} open={Boolean(subscription)} onOpenChange={(open) => { if (!open) setSubscription(undefined); }} school={subscription} busy={mutation.isPending} onSubmit={(payload) => subscription && mutation.mutate({ kind: "subscription", id: subscription.id, payload })} />
      <ConfirmDialog open={Boolean(confirm)} onOpenChange={(open) => { if (!open) setConfirm(null); }} title={confirm?.title ?? ""} description={confirm?.description ?? ""} confirmLabel={confirm?.label} variant={confirm?.destructive ? "destructive" : "default"} isPending={mutation.isPending} onConfirm={() => confirm?.run()} />
    </div>
  );
}
