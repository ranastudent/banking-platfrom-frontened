import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { api } from "../../lib/api/apiClient";
import { Badge, Heading, Pager, QueryState, TextDialog, label, unwrap, useStaffRole, useWrite, when, type Row } from "./shared";

export function AccountFreezesPage() {
  const { canInvestigate } = useStaffRole();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [form, setForm] = useState({ accountNumber: "", action: "FREEZE", reason: "" });
  const [decision, setDecision] = useState<{ item: Row; value: "APPROVED" | "REJECTED" } | null>(null);
  const query = useQuery({
    queryKey: ["risk", "freezes", status, page],
    queryFn: async () => unwrap(await api.get("/admin/account-freezes", { params: { page, limit: 10, ...(status && { status }) } })),
  });
  const write = useWrite(() => setDecision(null));
  const items: Row[] = query.data?.items ?? [];

  return (
    <section className="portal-content p7-content">
      <Heading title="Account Freezes" subtitle={`${query.data?.pending ?? 0} requests waiting. A second person always approves.`}
        action={<button className="btn btn-secondary" onClick={() => void query.refetch()}><RefreshCw size={15} /> Refresh</button>} />
      {canInvestigate && (
        <article className="portal-card p7-panel">
          <h2>New request</h2>
          <form className="p7-filters" onSubmit={(e) => {
            e.preventDefault();
            write.mutate({ url: "/admin/account-freezes", body: form, message: "Request sent for approval." },
              { onSuccess: () => setForm({ accountNumber: "", action: "FREEZE", reason: "" }) });
          }}>
            <input aria-label="Account number" value={form.accountNumber} onChange={(e) => setForm({ ...form, accountNumber: e.target.value })} placeholder="Account number" />
            <select aria-label="Action" value={form.action} onChange={(e) => setForm({ ...form, action: e.target.value })}>
              <option value="FREEZE">Freeze</option><option value="UNFREEZE">Release</option>
            </select>
            <input aria-label="Reason" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Reason (at least 10 characters)" />
            <button className="btn btn-primary" disabled={write.isPending || !form.accountNumber.trim() || form.reason.trim().length < 10}>Send request</button>
          </form>
        </article>
      )}
      <article className="portal-card p7-panel">
        <label style={{ fontSize: 11 }}>Status
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All</option>
            {["PENDING", "APPROVED", "REJECTED", "CANCELLED"].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <QueryState query={query} count={items.length} empty="No freeze requests." />
        {items.length > 0 && (
          <div className="p7-table-wrap">
            <table className="p7-table">
              <thead><tr><th>Request</th><th>Customer</th><th>Reason</th><th>Asked by</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {items.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.action === "FREEZE" ? "Freeze" : "Release"}</strong><br /><small className="muted">{when(r.createdAt)}{r.fraudCase && ` · ${r.fraudCase.caseNumber}`}</small></td>
                    <td>{r.account.user.name}<br /><small className="muted">{r.account.accountNumber} · {label(r.account.status)}</small></td>
                    <td>{r.reason}{r.decisionNote && <><br /><small className="muted">Decision: {r.decisionNote}</small></>}</td>
                    <td>{r.requestedBy.name}<br /><small className="muted">{label(r.requestedBy.role)}</small></td>
                    <td><Badge value={r.status} />{r.decidedBy && <><br /><small className="muted">by {r.decidedBy.name}</small></>}</td>
                    <td>
                      <div className="button-row">
                        {r.viewerCanDecide && <>
                          <button className="btn btn-primary btn-sm" onClick={() => setDecision({ item: r, value: "APPROVED" })}>Approve</button>
                          <button className="btn btn-secondary btn-sm" onClick={() => setDecision({ item: r, value: "REJECTED" })}>Reject</button>
                        </>}
                        {r.viewerCanCancel && <button className="btn btn-secondary btn-sm" onClick={() => write.mutate({ url: `/admin/account-freezes/${r.id}/cancel`, message: "Request cancelled." })}>Cancel</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager page={page} totalPages={query.data?.pagination?.totalPages ?? 1} go={setPage} />
      </article>
      {decision && (
        <TextDialog title={`${decision.value === "APPROVED" ? "Approve" : "Reject"} ${decision.item.action === "FREEZE" ? "freeze" : "release"} · ${decision.item.account.accountNumber}`}
          hint={decision.item.reason} field="Note (optional)" submit="Confirm" busy={write.isPending} close={() => setDecision(null)}
          onSubmit={(note) => write.mutate({ url: `/admin/account-freezes/${decision.item.id}/decision`, body: { decision: decision.value, ...(note && { note }) }, message: "Decision saved." })} />
      )}
    </section>
  );
}
