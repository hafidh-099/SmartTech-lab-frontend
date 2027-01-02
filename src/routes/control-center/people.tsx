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
import { controlCenterApi, type ControlCenterUser, type UserRole, type UserStatus } from "@/lib/control-center-api";
import { OneTimePasswordDialog, PageHeading, QueryError, StatusBadge } from "./shared";
import { apiErrorMessage, formatDate } from "./utils";
import { DeanFormDialog } from "./dialogs";

type Mode = "deans" | "users";
type ConfirmState = { title: string; description: string; label: string; run: () => void; destructive?: boolean } | null;
type Action = { kind: "status"; user: ControlCenterUser; status: UserStatus } | { kind: "deactivateDean"; user: ControlCenterUser } | { kind: "reset"; user: ControlCenterUser } | { kind: "editDean"; user: ControlCenterUser; payload: Record<string, unknown> };
type ActionResult = { kind: "reset"; result: { message: string; temporaryPassword?: string } } | { kind: "updated"; message?: string };

function PeopleTable({ mode }: { mode: Mode }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<UserStatus | "all">("all");
  const [role, setRole] = useState<UserRole | "all">("all");
  const [schoolId, setSchoolId] = useState("all");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<ControlCenterUser>();
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [password, setPassword] = useState<string>();
  const [passwordOpen, setPasswordOpen] = useState(false);
  const queryClient = useQueryClient();
  const params = {
    page,
    limit: 20,
    search: search || undefined,
    status: status === "all" ? undefined : status,
    role: mode === "users" && role !== "all" ? role : undefined,
    school_id: schoolId === "all" ? undefined : schoolId,
  };
  const query = useQuery({
    queryKey: ["cc", mode, params],
    queryFn: async () => (await (mode === "deans" ? controlCenterApi.deans(params) : controlCenterApi.users(params))).data,
  });
  const schoolsQuery = useQuery({
    queryKey: ["cc", "schools", { page: 1, limit: 100 }],
    queryFn: async () => (await controlCenterApi.schools({ page: 1, limit: 100 })).data,
  });
  const mutation = useMutation<ActionResult, unknown, Action>({
    mutationFn: async (action) => {
      switch (action.kind) {
        case "status":
          if (mode === "deans") await controlCenterApi.updateDeanStatus(action.user.id, action.status);
          else await controlCenterApi.updateUserStatus(action.user.id, action.status);
          return { kind: "updated" };
        case "deactivateDean":
          await controlCenterApi.deactivateDean(action.user.id);
          return { kind: "updated", message: "Dean deactivated." };
        case "editDean":
          await controlCenterApi.updateDean(action.user.id, action.payload);
          return { kind: "updated" };
        case "reset":
          return { kind: "reset", result: (await (mode === "deans" ? controlCenterApi.resetDeanPassword(action.user.id) : controlCenterApi.resetUserPassword(action.user.id))).data };
      }
    },
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ["cc"] });
      if (result.kind === "reset") {
        setPassword(result.result.temporaryPassword);
        setPasswordOpen(true);
        toast.success(result.result.message);
      } else {
        toast.success(result.message ?? "User updated.");
      }
      setConfirm(null);
      setEditing(undefined);
    },
    onError: (error) => toast.error(apiErrorMessage(error)),
  });

  const columns: Column<ControlCenterUser>[] = [
    { key: "name", header: "Name", cell: (user) => <div className="font-medium">{user.fullName}<div className="text-xs font-normal text-muted-foreground">{user.email}</div></div> },
    ...(mode === "users" ? [{ key: "role", header: "Role", cell: (user: ControlCenterUser) => <span className="capitalize">{user.role.replace("_", " ")}</span> }] : []),
    { key: "school", header: "School", cell: (user) => user.school ? <Link className="text-primary hover:underline" to={`/control-center/schools/${user.school.id}`}>{user.school.name}</Link> : "—" },
    { key: "status", header: "Status", cell: (user) => <StatusBadge status={user.status} /> },
    { key: "login", header: "Last login", cell: (user) => formatDate(user.lastLoginAt) },
    { key: "actions", header: "Actions", cell: (user) => user.role === "super_admin" ? <span className="text-xs text-muted-foreground">Protected account</span> : <div className="flex flex-wrap gap-1">
      {mode === "deans" && <Button size="sm" variant="ghost" onClick={() => setEditing(user)}>Edit</Button>}
      <Button size="sm" variant="outline" onClick={() => setConfirm({ title: "Reset password?", description: "A temporary password is displayed only if returned by the backend. Share securely.", label: "Reset password", destructive: true, run: () => mutation.mutate({ kind: "reset", user }) })}>Reset</Button>
      <Button size="sm" variant={user.status === "active" ? "destructive" : "default"} onClick={() => setConfirm({ title: user.status === "active" ? "Deactivate user?" : "Activate user?", description: user.role === "dean" ? "Changing dean status also synchronizes the school's subscription." : "This changes the user's ability to sign in.", label: user.status === "active" ? "Deactivate" : "Activate", destructive: user.status === "active", run: () => mutation.mutate(mode === "deans" && user.status === "active" ? { kind: "deactivateDean", user } : { kind: "status", user, status: user.status === "active" ? "inactive" : "active" }) })}>{user.status === "active" ? "Deactivate" : "Activate"}</Button>
    </div> },
  ];

  return (
    <div className="space-y-6">
      <PageHeading title={mode === "deans" ? "Deans" : "Users"} description={mode === "deans" ? "Manage school administrator access." : "Review users across all schools and manage account access."} />
      <Card><CardContent className="flex flex-col gap-3 p-4 lg:flex-row">
        <Input placeholder={`Search ${mode} by name or email…`} value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} className="lg:max-w-xs" />
        <Select value={status} onValueChange={(value) => { setStatus(value as UserStatus | "all"); setPage(1); }}><SelectTrigger className="lg:w-44"><SelectValue placeholder="Status" /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem><SelectItem value="active">Active</SelectItem><SelectItem value="pending">Pending</SelectItem><SelectItem value="inactive">Inactive</SelectItem></SelectContent></Select>
        {mode === "users" && <Select value={role} onValueChange={(value) => { setRole(value as UserRole | "all"); setPage(1); }}><SelectTrigger className="lg:w-44"><SelectValue placeholder="Role" /></SelectTrigger><SelectContent><SelectItem value="all">All roles</SelectItem><SelectItem value="dean">Dean</SelectItem><SelectItem value="technician">Technician</SelectItem><SelectItem value="teacher">Teacher</SelectItem><SelectItem value="super_admin">Super admin</SelectItem></SelectContent></Select>}
        <Select value={schoolId} onValueChange={(value) => { setSchoolId(value); setPage(1); }}><SelectTrigger className="lg:w-56"><SelectValue placeholder="School" /></SelectTrigger><SelectContent><SelectItem value="all">All schools</SelectItem>{schoolsQuery.data?.data.map((school) => <SelectItem key={school.id} value={school.id}>{school.name}</SelectItem>)}</SelectContent></Select>
      </CardContent></Card>
      {query.isError && <QueryError message={apiErrorMessage(query.error)} retry={() => void query.refetch()} />}
      <DataTable data={query.data?.data ?? []} columns={columns} isLoading={query.isLoading} emptyMessage={`No ${mode} found.`} />
      {query.data?.meta && <Pagination page={page} totalPages={query.data.meta.totalPages} onPageChange={setPage} />}
      {mode === "deans" && <DeanFormDialog key={`dean-${editing?.id ?? "none"}-${Boolean(editing)}`} open={Boolean(editing)} onOpenChange={(open) => { if (!open) setEditing(undefined); }} user={editing} busy={mutation.isPending} onSubmit={(payload) => editing && mutation.mutate({ kind: "editDean", user: editing, payload })} />}
      <ConfirmDialog open={Boolean(confirm)} onOpenChange={(open) => { if (!open) setConfirm(null); }} title={confirm?.title ?? ""} description={confirm?.description ?? ""} confirmLabel={confirm?.label} variant={confirm?.destructive ? "destructive" : "default"} isPending={mutation.isPending} onConfirm={() => confirm?.run()} />
      <OneTimePasswordDialog password={password} open={passwordOpen} onOpenChange={(open) => { setPasswordOpen(open); if (!open) setPassword(undefined); }} />
    </div>
  );
}

export function DeansPage() { return <PeopleTable mode="deans" />; }
export function UsersPage() { return <PeopleTable mode="users" />; }
