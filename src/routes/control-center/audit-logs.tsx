import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { DataTable, type Column } from "@/components/shared/data-table";
import { Pagination } from "@/components/shared/pagination";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { controlCenterApi, type AuditLog } from "@/lib/control-center-api";
import { PageHeading, QueryError } from "./shared";
import { apiErrorMessage } from "./utils";

export default function ControlCenterAuditLogs() {
  const [page, setPage] = useState(1);
  const [schoolId, setSchoolId] = useState("all");
  const [action, setAction] = useState("");
  const [entity, setEntity] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const schoolsQuery = useQuery({
    queryKey: ["cc", "schools", { page: 1, limit: 100 }],
    queryFn: async () => (await controlCenterApi.schools({ page: 1, limit: 100 })).data,
  });
  const params = {
    page,
    limit: 20,
    school_id: schoolId === "all" ? undefined : schoolId,
    action: action || undefined,
    entity: entity || undefined,
    from: from || undefined,
    to: to ? `${to}T23:59:59.999Z` : undefined,
  };
  const query = useQuery({
    queryKey: ["cc", "audit-logs", params],
    queryFn: async () => (await controlCenterApi.auditLogs(params)).data,
  });
  const columns: Column<AuditLog>[] = [
    { key: "time", header: "Time", cell: (log) => <time className="whitespace-nowrap">{new Date(log.createdAt).toLocaleString()}</time> },
    { key: "actor", header: "Actor", cell: (log) => <div>{log.user?.fullName ?? "System"}<div className="text-xs text-muted-foreground">{log.user?.email ?? "—"}</div></div> },
    { key: "action", header: "Action", cell: (log) => <span className="capitalize">{log.action.replaceAll("_", " ")}</span> },
    { key: "entity", header: "Entity", cell: (log) => <div>{log.entity}<div className="max-w-40 truncate text-xs text-muted-foreground" title={log.entityId}>{log.entityId}</div></div> },
    { key: "school", header: "School", cell: (log) => log.school?.name ?? "—" },
    { key: "metadata", header: "Metadata", cell: (log) => <details className="max-w-64"><summary className="cursor-pointer text-primary">View details</summary><pre className="mt-2 max-h-48 overflow-auto rounded bg-muted p-2 text-xs">{JSON.stringify(log.metadata ?? {}, null, 2)}</pre></details> },
  ];
  return (
    <div className="space-y-6">
      <PageHeading title="Audit logs" description="Read-only history of administrative changes across the system." />
      <Card><CardContent className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-5">
        <Select value={schoolId} onValueChange={(value) => { setSchoolId(value); setPage(1); }}><SelectTrigger><SelectValue placeholder="School" /></SelectTrigger><SelectContent><SelectItem value="all">All schools</SelectItem>{schoolsQuery.data?.data.map((school) => <SelectItem key={school.id} value={school.id}>{school.name}</SelectItem>)}</SelectContent></Select>
        <Input aria-label="Filter by action" placeholder="Action contains…" value={action} onChange={(event) => { setAction(event.target.value); setPage(1); }} />
        <Input aria-label="Filter by entity" placeholder="Entity contains…" value={entity} onChange={(event) => { setEntity(event.target.value); setPage(1); }} />
        <Input type="date" aria-label="From date" value={from} onChange={(event) => { setFrom(event.target.value); setPage(1); }} />
        <Input type="date" aria-label="To date" value={to} onChange={(event) => { setTo(event.target.value); setPage(1); }} />
      </CardContent></Card>
      {query.isError && <QueryError message={apiErrorMessage(query.error)} retry={() => void query.refetch()} />}
      <DataTable data={query.data?.data ?? []} columns={columns} isLoading={query.isLoading} emptyMessage="No audit events match these filters." />
      {query.data?.meta && <Pagination page={page} totalPages={query.data.meta.totalPages} onPageChange={setPage} />}
    </div>
  );
}
