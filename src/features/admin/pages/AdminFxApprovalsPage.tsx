import { humanize } from "../../../lib/utils/labels";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "../../../lib/api/apiClient";
import { unwrapApiData } from "../../../lib/api/apiTypes";
import { normalizeApiError } from "../../../lib/api/apiError";

type Row = {
  id: string; status: string; sourceCurrency: string | null; requestedCurrency: string; requestedAmount: string; bdtEquivalent: string | null;
  purposeCategory: string; purposeDescription: string; supportingReference: string | null; customerResponse: string | null;
  createdAt: string; expiresAt: string | null; usedAt: string | null;
  requiresSuperAdmin: boolean; canApprove: boolean; canDecide: boolean;
  user: { name: string; email: string; phone?: string | null; status: string };
  account: { accountNumber: string; status: string };
  approvalRecords: { id: string; decision: string; comment: string | null; createdAt: string; reviewer: { name: string } }[];
};

const FILTERS = ["PENDING", "NEEDS_MORE_INFORMATION", "APPROVED", "USED", "REJECTED", "EXPIRED", "CANCELLED", "ALL"];
const errorText = (error: unknown) => normalizeApiError(error).message;
// "FAMILY_SUPPORT" → "Family support"
const words = (value: string) => humanize(value);
const money = (value: string | null) => (value === null ? "—" : Number(value).toLocaleString(undefined, { maximumFractionDigits: 8 }));
const date = (value: string | null) => (value ? new Date(value).toLocaleString() : "—");

export function AdminFxApprovalsPage() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState("PENDING");
  const [targetId, setTargetId] = useState("");
  const [decision, setDecision] = useState("");
  const [comment, setComment] = useState("");
  const list = useQuery({
    queryKey: ["admin", "fx-approvals", status],
    refetchOnMount: "always",
    refetchInterval: 60_000,
    queryFn: async () =>
      unwrapApiData<{ requests: Row[] }>(await api.get("/admin/approvals/fx-requests", { params: { status, page: 1, limit: 100 } })).requests,
  });
  const target = list.data?.find((r) => r.id === targetId);
  const open = (id: string) => { setTargetId(id); setDecision(""); setComment(""); };
  const decide = useMutation({
    mutationFn: async () => api.post(`/admin/approvals/fx-requests/${targetId}/decision`, { decision, comment }),
    onSuccess: () => { toast.success("Decision recorded."); setTargetId(""); },
    onError: (error) => toast.error(errorText(error)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["admin", "fx-approvals"] }),
  });

  return (
    <section className="portal-content p7-content">
      <div className="p7-heading">
        <div>
          <p className="eyebrow">ADMINISTRATION</p>
          <h1>FX Approval Management</h1>
          <p className="muted">Requests to exchange more than the everyday limit. Very large amounts need a super admin.</p>
        </div>
      </div>
      <article className="portal-card p7-panel">
        <div className="p7-filters">
          <label>Show
            <select value={status} onChange={(e) => { setStatus(e.target.value); setTargetId(""); }}>
              {FILTERS.map((f) => <option key={f} value={f}>{words(f)}</option>)}
            </select>
          </label>
        </div>
        {list.isLoading ? <p className="muted" role="status">Loading requests…</p> : list.isError ? <p role="alert">{errorText(list.error)}</p> : list.data?.length === 0 ? (
          <p className="muted">No requests here.</p>
        ) : (
          <div className="p7-table-wrap">
            <table className="p7-table" aria-label="FX requests">
              <thead><tr><th>Customer</th><th>Wants</th><th>BDT value</th><th>Account</th><th>Purpose</th><th>Status</th><th>Requested</th><th></th></tr></thead>
              <tbody>
                {list.data?.map((r) => (
                  <tr key={r.id}>
                    <td>{r.user.name}<br /><small>{r.user.email}</small></td>
                    <td>{money(r.requestedAmount)} {r.requestedCurrency}<br /><small>pays in {r.sourceCurrency ?? "—"}</small></td>
                    <td>{money(r.bdtEquivalent)}{r.requiresSuperAdmin && <><br /><small>Super admin only</small></>}</td>
                    <td>{r.account.accountNumber}<br /><small>{r.account.status}</small></td>
                    <td>{words(r.purposeCategory)}</td>
                    <td>{words(r.status)}</td>
                    <td>{date(r.createdAt)}</td>
                    <td><button className="btn btn-primary btn-sm" onClick={() => open(r.id)}>{r.canDecide ? "Review" : "View"}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </article>

      {target && (
        <div className="p7-modal-backdrop">
          <form className="p7-modal" role="dialog" aria-label="FX request" style={{ maxHeight: "90vh", overflowY: "auto" }} onSubmit={(e) => { e.preventDefault(); decide.mutate(); }}>
            <h2>{money(target.requestedAmount)} {target.requestedCurrency} for {target.user.name}</h2>
            <p>BDT value: <strong>{money(target.bdtEquivalent)}</strong> · pays in {target.sourceCurrency ?? "—"}</p>
            <p>Customer: {target.user.email} {target.user.phone ?? ""} ({target.user.status})</p>
            <p>Account: {target.account.accountNumber} ({target.account.status})</p>
            <p>Purpose: {words(target.purposeCategory)}. {target.purposeDescription}</p>
            <p>Document reference: {target.supportingReference ?? "—"}</p>
            {target.customerResponse && <p>Customer’s answer: {target.customerResponse}</p>}
            {target.expiresAt && <p>Valid until: {date(target.expiresAt)}</p>}
            {target.usedAt && <p>Used: {date(target.usedAt)}</p>}
            {target.approvalRecords.length > 0 && (
              <div>
                <strong>History</strong>
                {target.approvalRecords.map((h) => <p key={h.id}>{date(h.createdAt)}: {words(h.decision)} by {h.reviewer.name}. {h.comment}</p>)}
              </div>
            )}
            {target.canDecide && (
              <>
                <label>Decision
                  <select value={decision} required onChange={(e) => setDecision(e.target.value)}>
                    <option value="">Choose a decision</option>
                    <option value="APPROVED" disabled={!target.canApprove}>APPROVE{target.canApprove ? "" : " (super admin only)"}</option>
                    <option value="REJECTED">REJECT</option>
                    <option value="NEEDS_MORE_INFORMATION">ASK FOR MORE INFORMATION</option>
                  </select>
                </label>
                <label>Comment (the customer sees this)
                  <textarea value={comment} onChange={(e) => setComment(e.target.value)} minLength={3} maxLength={1000} required />
                </label>
              </>
            )}
            <div className="button-row">
              <button type="button" className="btn btn-secondary" onClick={() => setTargetId("")}>Close</button>
              {target.canDecide && <button className="btn btn-primary" disabled={decide.isPending}>Submit decision</button>}
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
