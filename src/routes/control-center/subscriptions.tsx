import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { apiErrorMessage, formatDate } from "./utils";
import { SubscriptionFormDialog } from "./dialogs";

type ConfirmState = { title: string; description: string; label: string; run: () => void; destructive?: boolean } | null;
export default function ControlCenterSubscriptions() {
  const [status, setStatus] = useState<SubscriptionStatus | "all">("all");
  const [within, setWithin] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<School>();
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const queryClient = useQueryClient();
  const summaryQuery = useQuery({
    queryKey: ["cc", "subscriptions", "summary"],
    queryFn: async () => (await controlCenterApi.subscriptionSummary()).data,
  });
  const params = { page, limit: 20, status: status === "all" ? undefined : status, expiring_within_days: within ? Number(within) : undefined };
  const query = useQuery({
    queryKey: ["cc", "subscriptions", params],
    queryFn: async () => (await controlCenterApi.subscriptions(params)).data,
  });
  const deansQuery = useQuery({
    queryKey: ["cc", "deans", { page: 1, limit: 100 }],
    queryFn: async () => (await controlCenterApi.deans({ page: 1, limit: 100 })).data,
  });
  const mutation = useMutation({
    mutationFn: async ({ type, id, payload }: { type: "edit" | "lock" | "unlock"; id: string; payload?: Record<string, unknown> }) => {
      if (type === "edit") return (await controlCenterApi.updateSubscription(id, payload ?? {})).data;
      if (type === "lock") return (await controlCenterApi.lockSchool(id)).data;
      return (await controlCenterApi.unlockSchool(id)).data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["cc"] });
      toast.success("Subscription updated.");
      setEditing(undefined);
      setConfirm(null);
    },
    onError: (error) => toast.error(apiErrorMessage(error)),
  });
  const columns: Column<School>[] = [
    { key: "school", header: "School", cell: (school) => <div><Link className="font-medium text-primary hover:underline" to={`/control-center/schools/${school.id}`}>{school.name}</Link><div className="text-xs text-muted-foreground">{school.schoolCode}{school.dean ? ` · ${school.dean.fullName}` : ""}</div></div> },
    { key: "status", header: "Status", cell: (school) => <StatusBadge status={school.computedState ?? school.subscriptionStatus} /> },
    { key: "expiry", header: "License expiry", cell: (school) => formatDate(school.licenseExpiryDate) },
    { key: "days", header: "Days remaining", cell: (school) => <span className={school.daysRemaining !== null && school.daysRemaining !== undefined && school.daysRemaining < 0 ? "font-semibold text-destructive-soft-foreground" : school.daysRemaining !== null && school.daysRemaining !== undefined && school.daysRemaining <= 30 ? "font-semibold text-warning-soft-foreground" : ""}>{school.daysRemaining ?? "—"}</span> },
    { key: "actions", header: "Actions", cell: (school) => <div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => setEditing(school)}>Edit subscription</Button>{school.subscriptionStatus === "locked" ? <Button size="sm" onClick={() => setConfirm({ title: "Unlock school?", description: "This restores the school's subscription to active.", label: "Unlock", run: () => mutation.mutate({ type: "unlock", id: school.id }) })}>Unlock</Button> : <Button size="sm" variant="destructive" onClick={() => setConfirm({ title: "Lock school?", description: "Users in this school will be unable to sign in.", label: "Lock", destructive: true, run: () => mutation.mutate({ type: "lock", id: school.id }) })}>Lock</Button>}</div> },
  ];
  const counts = summaryQuery.data?.counts;
  const deanBySchool = new Map((deansQuery.data?.data ?? []).map((dean) => [dean.schoolId, dean]));
  const subscriptionRows = (query.data?.data ?? []).map((school) => ({ ...school, dean: deanBySchool.get(school.id) ?? null }));
  return (
    <div className="space-y-6">
      <PageHeading title="Subscriptions" description="Monitor license status, expiry dates, and upcoming renewals." />
      {summaryQuery.isError && <QueryError message={apiErrorMessage(summaryQuery.error)} retry={() => void summaryQuery.refetch()} />}
      {deansQuery.isError && <QueryError message="Dean names could not be loaded." retry={() => void deansQuery.refetch()} />}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Active", counts?.active ?? 0],
          ["Expiring soon", counts?.expiringSoon ?? 0],
          ["Expired", counts?.expired ?? 0],
          ["Locked", counts?.locked ?? 0],
        ].map(([label, count]) => <Card key={label}><CardContent className="p-5"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-semibold">{count}</p></CardContent></Card>)}
      </section>
      <Card><CardContent className="flex flex-col gap-3 p-4 sm:flex-row">
        <Select value={status} onValueChange={(value) => { setStatus(value as SubscriptionStatus | "all"); setPage(1); }}><SelectTrigger className="sm:w-52"><SelectValue placeholder="Status" /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem><SelectItem value="active">Active</SelectItem><SelectItem value="expired">Expired</SelectItem><SelectItem value="locked">Locked</SelectItem></SelectContent></Select>
        <Input type="number" min="0" placeholder="Expiring within days" aria-label="Expiring within days" value={within} onChange={(event) => { setWithin(event.target.value); setPage(1); }} className="sm:max-w-56" />
      </CardContent></Card>
      {query.isError && <QueryError message={apiErrorMessage(query.error)} retry={() => void query.refetch()} />}
      <DataTable data={subscriptionRows} columns={columns} isLoading={query.isLoading || deansQuery.isLoading} emptyMessage="No subscriptions match these filters." />
      {query.data?.meta && <Pagination page={page} totalPages={query.data.meta.totalPages} onPageChange={setPage} />}
      <SubscriptionFormDialog key={`subscription-${editing?.id ?? "none"}-${Boolean(editing)}`} open={Boolean(editing)} onOpenChange={(open) => { if (!open) setEditing(undefined); }} school={editing} busy={mutation.isPending} onSubmit={(payload) => editing && mutation.mutate({ type: "edit", id: editing.id, payload })} />
      <ConfirmDialog open={Boolean(confirm)} onOpenChange={(open) => { if (!open) setConfirm(null); }} title={confirm?.title ?? ""} description={confirm?.description ?? ""} confirmLabel={confirm?.label} variant={confirm?.destructive ? "destructive" : "default"} isPending={mutation.isPending} onConfirm={() => confirm?.run()} />
    </div>
  );
}
