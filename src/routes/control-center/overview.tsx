import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Beaker, Building2, CalendarClock, FlaskConical, RefreshCw, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { controlCenterApi } from "@/lib/control-center-api";
import { PageHeading, QueryError, StatusBadge } from "./shared";
import { formatDate } from "./utils";

function StatCard({ label, value, hint, icon: Icon }: { label: string; value: number; hint?: string; icon: typeof Building2 }) {
  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-4 p-5">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-2 text-3xl font-semibold">{value.toLocaleString()}</p>
          {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
        </div>
        <div className="rounded-lg bg-primary/10 p-2 text-primary"><Icon className="h-5 w-5" /></div>
      </CardContent>
    </Card>
  );
}

export default function ControlCenterOverview() {
  const query = useQuery({
    queryKey: ["cc", "overview"],
    queryFn: async () => (await controlCenterApi.overview()).data,
  });
  const data = query.data;
  const schools = data?.totals.schools;
  const users = data?.totals.users;

  return (
    <div className="space-y-6">
      <PageHeading
        title="Control Center"
        description="System-wide operations and subscription health."
        action={<Button variant="outline" onClick={() => void query.refetch()} disabled={query.isFetching}><RefreshCw /> Refresh</Button>}
      />
      {query.isError && <QueryError message="Could not load the overview." retry={() => void query.refetch()} />}
      {query.isLoading && <div className="space-y-6"><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 8 }, (_, index) => <Skeleton key={index} className="h-28 rounded-xl" />)}</div><div className="grid gap-6 xl:grid-cols-2"><Skeleton className="h-72 rounded-xl" /><Skeleton className="h-72 rounded-xl" /></div></div>}
      {data && (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total schools" value={(schools?.active ?? 0) + (schools?.expired ?? 0) + (schools?.locked ?? 0)} hint={`${schools?.active ?? 0} active · ${schools?.expired ?? 0} expired · ${schools?.locked ?? 0} locked`} icon={Building2} />
            <StatCard label="Total users" value={(users?.byRole.dean ?? 0) + (users?.byRole.technician ?? 0) + (users?.byRole.teacher ?? 0)} hint={`${users?.byRole.dean ?? 0} deans · ${users?.byRole.technician ?? 0} technicians · ${users?.byRole.teacher ?? 0} teachers`} icon={Users} />
            <StatCard label="Expiring soon" value={data.expiringSubscriptions.length} hint="Within the next 30 days" icon={CalendarClock} />
            <StatCard label="Pending bookings" value={data.totals.bookings.pending} icon={CalendarClock} />
            <StatCard label="Unpaid breakages" value={data.totals.breakages.unpaid} icon={AlertTriangle} />
            <StatCard label="Chemicals" value={data.totals.chemicals} icon={FlaskConical} />
            <StatCard label="Equipment" value={data.totals.equipment} icon={Beaker} />
            <StatCard label="Locked schools" value={schools?.locked ?? 0} icon={AlertTriangle} />
          </section>

          <div className="grid gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Expiring subscriptions</CardTitle></CardHeader>
              <CardContent>
                {data.expiringSubscriptions.length === 0 ? (
                  <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">No subscriptions expire in the next 30 days.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead><tr className="border-b text-left text-muted-foreground"><th className="pb-3 font-medium">School</th><th className="pb-3 font-medium">Expiry</th><th className="pb-3 text-right font-medium">Days left</th></tr></thead>
                      <tbody>{data.expiringSubscriptions.map((school) => (
                        <tr key={school.id} className="border-b last:border-0">
                          <td className="py-3"><Link className="font-medium text-primary hover:underline" to={`/control-center/schools/${school.id}`}>{school.name}</Link><div className="text-xs text-muted-foreground">{school.schoolCode}</div></td>
                          <td className="py-3">{formatDate(school.licenseExpiryDate)}</td>
                          <td className="py-3 text-right"><StatusBadge status="expiring_soon" /> <span className="ml-1">{school.daysRemaining ?? "—"}</span></td>
                        </tr>
                      ))}</tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Recent activity</CardTitle></CardHeader>
              <CardContent>
                {data.recentActivity.length === 0 ? (
                  <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">No activity recorded yet.</p>
                ) : (
                  <div className="space-y-4">
                    {data.recentActivity.slice(0, 10).map((log) => (
                      <div key={log.id} className="flex items-start justify-between gap-4 border-b pb-3 last:border-0 last:pb-0">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{log.action.replaceAll("_", " ")}</p>
                          <p className="text-xs text-muted-foreground">{log.user?.fullName ?? "System"} · {log.entity}{log.school?.name ? ` · ${log.school.name}` : ""}</p>
                        </div>
                        <time className="shrink-0 text-xs text-muted-foreground">{new Date(log.createdAt).toLocaleString()}</time>
                      </div>
                    ))}
                    <Button asChild variant="link" className="px-0"><Link to="/control-center/audit-logs">View all audit logs</Link></Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
