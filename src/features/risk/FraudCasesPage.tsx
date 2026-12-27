import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { api } from "../../lib/api/apiClient";
import {
  Badge, Dialog, FreezeDialog, Heading, QueryState,
  errorText, label, money, unwrap, useStaffRole, useWrite, when, type Row,
} from "./shared";

const NEXT = ["INVESTIGATING", "PENDING_INFORMATION", "ESCALATED", "RESOLVED", "CLOSED"];
const RESOLUTIONS = ["CONFIRMED_FRAUD", "NO_FRAUD", "INCONCLUSIVE", "DUPLICATE", "OTHER"];
const EVIDENCE = ["TRANSACTION_REFERENCE", "DOCUMENT", "IMAGE", "SYSTEM_LOG", "EXTERNAL_REFERENCE", "OTHER"];

function CaseDetail({ id, close }: { id: string; close: () => void }) {
  const { canInvestigate } = useStaffRole();
  const query = useQuery({ queryKey: ["risk", "case", id], queryFn: async () => unwrap(await api.get(`/admin/fraud/cases/${id}`)) });
  const assignees = useQuery({ queryKey: ["risk", "assignees"], enabled: canInvestigate, queryFn: async () => unwrap(await api.get("/admin/fraud/assignees")) });
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("");
  const [resolution, setResolution] = useState("");
  const [comment, setComment] = useState("");
  const [evidence, setEvidence] = useState({ evidenceType: "TRANSACTION_REFERENCE", storageRef: "", description: "" });
  const [freeze, setFreeze] = useState<Row | null>(null);
  const write = useWrite();
  const c: Row | undefined = query.data;
  const finishing = status === "RESOLVED" || status === "CLOSED";

  if (!c) {
    return <Dialog title="Case" close={close}><p role={query.isError ? "alert" : "status"}>{query.isError ? errorText(query.error) : "Loading…"}</p></Dialog>;
  }
  return (
    <Dialog title={c.caseNumber} close={close}>
      <p><strong>{c.title}</strong> <Badge value={c.priority} /> <Badge value={c.status} /> {c.resolution && <Badge value={c.resolution} />}</p>
      <p className="muted">Opened {when(c.openedAt)}{c.createdBy && ` by ${c.createdBy.name}`} · Assigned to {c.assignedAnalyst?.name ?? "nobody"}</p>
      {c.resolutionSummary && <p>{c.resolutionSummary}</p>}

      {!canInvestigate && <p className="muted">View only. A risk analyst investigates this case.</p>}

      <h3>Linked alerts</h3>
      {c.alerts.map(({ fraudAlert: a }: Row) => (
        <p key={a.id}><Badge value={a.severity} /> {a.title} — {a.user?.name ?? "Unknown"}{a.transaction && `, ${money(a.transaction.amount, a.transaction.currencyCode)} (${a.transaction.reference.slice(0, 17)}…)`}</p>
      ))}

      <h3>Accounts</h3>
      {c.accounts.length ? c.accounts.map((a: Row) => (
        <p key={a.id}>{a.accountNumber} <Badge value={a.status} />{" "}
          {canInvestigate && a.status !== "CLOSED" && (
            <button className="btn btn-secondary btn-sm" onClick={() => setFreeze(a)}>{a.frozenByBank ? "Request release" : "Request freeze"}</button>
          )}
        </p>
      )) : <p className="muted">No account linked.</p>}
      {c.freezeRequests.map((r: Row) => <p key={r.id} className="muted">{label(r.action)} request for {r.account.accountNumber}: <Badge value={r.status} /></p>)}

      {canInvestigate && <>
        <h3>Assignment</h3>
        <select aria-label="Assign to" value={c.assignedAnalystId ?? ""} disabled={write.isPending}
          onChange={(e) => e.target.value && write.mutate({ url: `/admin/fraud/cases/${id}/assignments`, body: { assignedToId: e.target.value }, message: "Case assigned." })}>
          <option value="">Choose an analyst…</option>
          {c.assignedAnalyst && !(assignees.data ?? []).some((u: Row) => u.id === c.assignedAnalystId) && <option value={c.assignedAnalystId} disabled>{c.assignedAnalyst.name} (not an analyst)</option>}
          {(assignees.data ?? []).map((u: Row) => <option key={u.id} value={u.id}>{u.name} — {u.email}</option>)}
        </select>

        <h3>Change status</h3>
        <div className="p7-filters">
          <select aria-label="New status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Choose…</option>{NEXT.map((s) => <option key={s} value={s}>{label(s)}</option>)}
          </select>
          {finishing && (
            <select aria-label="Resolution" value={resolution} onChange={(e) => setResolution(e.target.value)}>
              <option value="">Result…</option>{RESOLUTIONS.map((s) => <option key={s} value={s}>{label(s)}</option>)}
            </select>
          )}
          <input aria-label="Status note" value={comment} onChange={(e) => setComment(e.target.value)} placeholder={finishing ? "Summary of findings (required)" : "Note (optional)"} />
          <button className="btn btn-primary btn-sm" disabled={!status || write.isPending || (finishing && (!resolution || !comment.trim()))}
            onClick={() => write.mutate(
              { url: `/admin/fraud/cases/${id}`, method: "patch", body: { status, ...(comment.trim() && { comment: comment.trim() }), ...(finishing && { resolution }) }, message: "Case updated." },
              { onSuccess: () => { setStatus(""); setComment(""); setResolution(""); } },
            )}>Save</button>
        </div>
      </>}

      <h3>Notes</h3>
      {canInvestigate && <>
        <textarea aria-label="New note" value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="What did you check, and what did you find?" />
        <div className="button-row">
          <button className="btn btn-secondary btn-sm" disabled={!note.trim() || write.isPending}
            onClick={() => write.mutate({ url: `/admin/fraud/cases/${id}/notes`, body: { body: note }, message: "Note added." }, { onSuccess: () => setNote("") })}>Add note</button>
        </div>
      </>}
      {c.notes.map((n: Row) => <p key={n.id}>{n.body}<br /><small className="muted">{n.author.name} · {when(n.createdAt)}</small></p>)}

      <h3>Evidence</h3>
      {canInvestigate && (
        <div className="p7-filters">
          <select aria-label="Evidence type" value={evidence.evidenceType} onChange={(e) => setEvidence({ ...evidence, evidenceType: e.target.value })}>
            {EVIDENCE.map((s) => <option key={s} value={s}>{label(s)}</option>)}
          </select>
          <input aria-label="Reference" value={evidence.storageRef} onChange={(e) => setEvidence({ ...evidence, storageRef: e.target.value })} placeholder="Reference or storage ID" />
          <input aria-label="Description" value={evidence.description} onChange={(e) => setEvidence({ ...evidence, description: e.target.value })} placeholder="What it shows" />
          <button className="btn btn-secondary btn-sm" disabled={!evidence.storageRef.trim() || write.isPending}
            onClick={() => write.mutate({ url: `/admin/fraud/cases/${id}/evidence`, body: evidence, message: "Evidence added." }, { onSuccess: () => setEvidence({ ...evidence, storageRef: "", description: "" }) })}>Add</button>
        </div>
      )}
      {c.evidenceItems.length ? c.evidenceItems.map((e: Row) => (
        <p key={e.id}><strong>{label(e.evidenceType)}</strong>: {e.storageRef}{e.description && ` — ${e.description}`}<br /><small className="muted">{e.uploadedBy.name} · {when(e.createdAt)}</small></p>
      )) : <p className="muted">None yet.</p>}

      <h3>History</h3>
      {c.auditHistory.map((h: Row) => (
        <p key={h.id}><small>{when(h.createdAt)} · {h.actorName ?? "System"} · {label(h.action)}{h.toStatus && ` → ${label(h.toStatus)}`}{h.comment && ` — ${h.comment}`}</small></p>
      ))}
      {freeze && <FreezeDialog accountNumber={freeze.accountNumber} action={freeze.frozenByBank ? "UNFREEZE" : "FREEZE"} fraudCaseId={id} close={() => setFreeze(null)} />}
    </Dialog>
  );
}

export function FraudCasesPage() {
  const [params, setParams] = useSearchParams();
  const selected = params.get("case") ?? "";
  const query = useQuery({ queryKey: ["risk", "cases"], queryFn: async () => unwrap(await api.get("/admin/fraud/cases")) });
  const items: Row[] = query.data ?? [];

  return (
    <section className="portal-content p7-content">
      <Heading title="Fraud Cases" subtitle="Investigations started from alerts."
        action={<button className="btn btn-secondary" onClick={() => void query.refetch()}><RefreshCw size={15} /> Refresh</button>} />
      <article className="portal-card p7-panel">
        <QueryState query={query} count={items.length} empty="No cases yet. Use “Start a case” on a fraud alert." />
        {items.length > 0 && (
          <div className="p7-table-wrap">
            <table className="p7-table">
              <thead><tr><th>Case</th><th>Customer</th><th>Priority</th><th>Status</th><th>Assigned to</th><th>Opened</th><th>Actions</th></tr></thead>
              <tbody>
                {items.map((c) => {
                  const first = c.alerts?.[0]?.fraudAlert;
                  return (
                    <tr key={c.id}>
                      <td>{c.caseNumber}<br /><small className="muted">{c.title}</small></td>
                      <td>{first?.user?.name ?? "—"}{first?.transaction && <><br /><small className="muted">{money(first.transaction.amount, first.transaction.currencyCode)}</small></>}</td>
                      <td><Badge value={c.priority} /></td>
                      <td><Badge value={c.status} /></td>
                      <td>{c.assignedAnalyst?.name ?? "—"}</td>
                      <td>{when(c.openedAt)}</td>
                      <td><button className="btn btn-primary btn-sm" onClick={() => setParams({ case: c.id })}>Open</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </article>
      {selected && <CaseDetail key={selected} id={selected} close={() => setParams({})} />}
    </section>
  );
}
