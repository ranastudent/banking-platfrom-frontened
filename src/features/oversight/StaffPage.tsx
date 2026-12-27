import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "../../lib/api/apiClient";
import { useAuth } from "../../app/providers/AuthProvider";
import { Badge, Dialog, Heading, QueryState, errorText, label, unwrap, when, type Row } from "../risk/shared";

const ROLES = ["ADMIN", "RISK_ANALYST", "SUPPORT", "AUDITOR"];

export function StaffPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ name: "", email: "", role: "SUPPORT" });
  const [change, setChange] = useState<{ person: Row; role: string } | null>(null);
  const query = useQuery({ queryKey: ["staff"], retry: false, queryFn: async () => unwrap(await api.get("/admin/staff")) });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["staff"] });
  const create = useMutation({
    mutationFn: async () => unwrap(await api.post("/admin/staff", form)),
    onSuccess: (data: any) => {
      if (data.invited) toast.success("Account created. An invitation email was sent.");
      else toast.warning("Account created, but the email could not be sent. Ask them to use “Forgot password”.", { duration: 9000 });
      setForm({ name: "", email: "", role: "SUPPORT" });
      void refresh();
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const setRole = useMutation({
    mutationFn: ({ person, role }: { person: Row; role: string }) => api.patch(`/admin/staff/${person.id}/role`, { role }),
    onSuccess: () => { toast.success("Role changed. They have to sign in again."); setChange(null); void refresh(); },
    onError: (e) => toast.error(errorText(e)),
  });
  const staff: Row[] = query.data?.staff ?? [];

  return (
    <section className="portal-content p7-content">
      <Heading eyebrow="ADMINISTRATION" title="Staff Management" subtitle="Create staff accounts and change roles. Super Admin only; every change is written to the audit log." />
      {query.isError ? <div className="p7-state p7-error" role="alert">{errorText(query.error)}</div> : <>
        <article className="portal-card p7-panel">
          <div className="p7-panel-head"><div><h2>Add a staff member</h2><p>They set their own password with “Forgot password” on the sign-in page.</p></div></div>
          <form className="p7-form-grid" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
            <label>Name<input required minLength={2} maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label>Email<input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
            <label>Role<select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>{ROLES.map((r) => <option key={r} value={r}>{label(r)}</option>)}</select></label>
            <div className="button-row"><button className="btn btn-primary" disabled={create.isPending}>{create.isPending ? "Creating…" : "Create account"}</button></div>
          </form>
        </article>
        <article className="portal-card p7-panel">
          <div className="p7-panel-head"><div><h2>Staff</h2><p>{staff.length} accounts</p></div></div>
          <QueryState query={query} count={staff.length} empty="No staff accounts." />
          {staff.length > 0 && <div className="p7-table-wrap"><table className="p7-table">
            <thead><tr><th>Name</th><th>Role</th><th>Status</th><th>Added</th><th>Change role</th></tr></thead>
            <tbody>{staff.map((person) => (
              <tr key={person.id}>
                <td><strong>{person.name}</strong><br /><small>{person.email}</small></td>
                <td>{person.isSuperAdmin ? "Super Admin" : label(person.role)}</td>
                <td><Badge value={person.status} /></td>
                <td>{when(person.createdAt)}</td>
                <td>{person.isSuperAdmin || person.id === user?.id ? <small className="muted">Cannot be changed here</small> : (
                  <select aria-label={`Role for ${person.email}`} value={person.role} onChange={(e) => setChange({ person, role: e.target.value })}>
                    {ROLES.map((r) => <option key={r} value={r}>{label(r)}</option>)}
                  </select>
                )}</td>
              </tr>
            ))}</tbody>
          </table></div>}
        </article>
      </>}
      {change && (
        <Dialog title="Change role" close={() => setChange(null)}>
          <p>{change.person.name} ({change.person.email}): {label(change.person.role)} → <strong>{label(change.role)}</strong></p>
          <div className="button-row">
            <button className="btn btn-primary" disabled={setRole.isPending} onClick={() => setRole.mutate(change)}>Change role</button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
