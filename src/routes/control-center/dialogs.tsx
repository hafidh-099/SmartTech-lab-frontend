import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { School, SubscriptionStatus } from "@/lib/control-center-api";

type SchoolValues = {
  name: string;
  region: string;
  district: string;
  email: string;
  phone: string;
};

const emptySchool: SchoolValues = { name: "", region: "", district: "", email: "", phone: "" };

export function SchoolFormDialog({
  open,
  onOpenChange,
  initial,
  allowDean = false,
  busy = false,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial?: School;
  allowDean?: boolean;
  busy?: boolean;
  onSubmit: (values: SchoolValues & { dean_full_name?: string; dean_email?: string; dean_phone?: string }) => void;
}) {
  const [values, setValues] = useState<SchoolValues>(() => initial ? {
    name: initial.name,
    region: initial.region ?? "",
    district: initial.district ?? "",
    email: initial.email,
    phone: initial.phone ?? "",
  } : emptySchool);
  const [withDean, setWithDean] = useState(false);
  const [dean, setDean] = useState({ fullName: "", email: "", phone: "" });
  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit({
      ...values,
      ...(allowDean && withDean ? {
        dean_full_name: dean.fullName,
        dean_email: dean.email,
        dean_phone: dean.phone || undefined,
      } : {}),
    });
  }
  const field = (key: keyof SchoolValues, label: string, required = false) => (
    <div className="space-y-2" key={key}>
      <Label htmlFor={`school-${key}`}>{label}</Label>
      <Input id={`school-${key}`} type={key === "email" ? "email" : "text"} value={values[key]} required={required} onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))} />
    </div>
  );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{initial ? "Edit school" : "Create school"}</DialogTitle>
          <DialogDescription>{initial ? "Update the school's contact and location details." : "Create a school and optionally provision its dean."}</DialogDescription>
        </DialogHeader>
        <form className="space-y-5" onSubmit={submit}>
          <div className="grid gap-4 sm:grid-cols-2">
            {field("name", "School name", true)}
            {field("email", "School email", true)}
            {field("region", "Region")}
            {field("district", "District")}
            {field("phone", "Phone")}
          </div>
          {allowDean && (
            <section className="space-y-3 rounded-lg border p-4">
              <label className="flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" checked={withDean} onChange={(event) => setWithDean(event.target.checked)} />
                Create dean for this school
              </label>
              <p className="text-sm text-muted-foreground">Dean starts pending — the school is locked until you activate the dean.</p>
              {withDean && <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2"><Label>Dean full name</Label><Input required value={dean.fullName} onChange={(event) => setDean({ ...dean, fullName: event.target.value })} /></div>
                <div className="space-y-2"><Label>Dean email</Label><Input type="email" required value={dean.email} onChange={(event) => setDean({ ...dean, email: event.target.value })} /></div>
                <div className="space-y-2"><Label>Dean phone</Label><Input value={dean.phone} onChange={(event) => setDean({ ...dean, phone: event.target.value })} /></div>
              </div>}
            </section>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? "Saving…" : initial ? "Save changes" : "Create school"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function SubscriptionFormDialog({
  open,
  onOpenChange,
  school,
  busy = false,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  school?: School;
  busy?: boolean;
  onSubmit: (values: { subscription_status: SubscriptionStatus; license_expiry_date?: string }) => void;
}) {
  const [status, setStatus] = useState<SubscriptionStatus>(school?.subscriptionStatus ?? "active");
  const [expiry, setExpiry] = useState(school?.licenseExpiryDate?.slice(0, 10) ?? "");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Update subscription</DialogTitle><DialogDescription>Save a manual subscription override. A later dean status change will synchronize the subscription again.</DialogDescription></DialogHeader>
        <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); onSubmit({ subscription_status: status, license_expiry_date: expiry || undefined }); }}>
          <div className="space-y-2"><Label>Status</Label><Select value={status} onValueChange={(value) => setStatus(value as SubscriptionStatus)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="active">Active</SelectItem><SelectItem value="expired">Expired</SelectItem><SelectItem value="locked">Locked</SelectItem></SelectContent></Select></div>
          <div className="space-y-2"><Label>License expiry date</Label><Input type="date" value={expiry} onChange={(event) => setExpiry(event.target.value)} /></div>
          <DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save subscription"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DeanFormDialog({
  open,
  onOpenChange,
  user,
  busy = false,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user?: { fullName: string; email: string; phone: string | null };
  busy?: boolean;
  onSubmit: (values: { full_name: string; email: string; phone: string }) => void;
}) {
  const [fullName, setFullName] = useState(user?.fullName ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Edit dean</DialogTitle><DialogDescription>Update the dean's contact information.</DialogDescription></DialogHeader>
        <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); onSubmit({ full_name: fullName, email, phone }); }}>
          <div className="space-y-2"><Label>Full name</Label><Input required value={fullName} onChange={(event) => setFullName(event.target.value)} /></div>
          <div className="space-y-2"><Label>Email</Label><Input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></div>
          <div className="space-y-2"><Label>Phone</Label><Input value={phone} onChange={(event) => setPhone(event.target.value)} /></div>
          <DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save dean"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
