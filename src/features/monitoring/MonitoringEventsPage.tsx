import { useState } from "react";
import { isSourceCode, sourceName } from "../../lib/utils/labels";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { RefreshCw, Search } from "lucide-react";
import { api } from "../../lib/api/apiClient";
import { useAuth } from "../../app/providers/AuthProvider";

type Row = Record<string, any>;
const STATUSES = ["PENDING", "PROCESSING", "PROCESSED", "FAILED", "DEAD_LETTER"];
const TYPES = ["COMPLETED", "ON_HOLD", "FAILED", "CANCELLED", "REJECTED", "REFUNDED"].map((s) => `TRANSACTION_${s}`);

const unwrap = (r: any) => r?.data?.data ?? r?.data;
const errorText = (e: any) => e?.response?.data?.error?.message ?? e?.response?.data?.message ?? e?.message ?? "Request failed.";
const when = (v?: string) => (v ? new Date(v).toLocaleString() : "—");
const label = (v?: string) => (isSourceCode(v) ? sourceName(v) : String(v ?? "—").replaceAll("_", " "));
const amountOf = (e: Row) => {
  const value = e.transaction?.amount ?? e.payload?.amount;
  const currency = e.transaction?.currencyCode ?? e.payload?.currencyCode ?? "";
  return value == null ? "—" : `${Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${currency}`;
};
const tone = (status: string) =>
  status === "PROCESSED" ? "success" : status === "FAILED" || status === "DEAD_LETTER" ? "danger" : "warning";
const Status = ({ value }: { value: string }) => <span className={`status-badge p7-badge ${tone(value)}`}>{label(value)}</span>;

export function MonitoringEventsPage() {
  const { user } = useAuth();
  const role = String(user?.role ?? "").toUpperCase();
  const canReprocess = role === "ADMIN" || role === "RISK_ANALYST";
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [eventType, setEventType] = useState("");
  const [term, setTerm] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState("");

  const list = useQuery({
    queryKey: ["monitoring-events", page, status, eventType, search],
    queryFn: async () =>
      unwrap(await api.get("/admin/monitoring/events", {
        params: { page, limit: 20, ...(status && { status }), ...(eventType && { eventType }), ...(search && { search }) },
      })),
  });
  const detail = useQuery({
    queryKey: ["monitoring-event", selected],
    enabled: Boolean(selected),
    queryFn: async () => unwrap(await api.get(`/admin/monitoring/events/${selected}`)),
  });
  const reprocess = useMutation({
    mutationFn: (id: string) => api.post(`/admin/monitoring/events/${id}/reprocess`),
    onSuccess: () => toast.success("Event processed again."),
    onError: (e) => toast.error(errorText(e)),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["monitoring-events"] });
      void queryClient.invalidateQueries({ queryKey: ["monitoring-event"] });
    },
  });

  const events: Row[] = list.data?.items ?? [];
  const summary: Row = list.data?.summary ?? {};
  const pagination = list.data?.pagination ?? { page: 1, totalPages: 1, total: 0 };
  const item: Row | undefined = detail.data;
  const filterBy = (setter: (v: string) => void) => (value: string) => { setter(value); setPage(1); };

  return (
    <section className="portal-content p7-content">
      <div className="p7-heading">
        <div>
          <p className="eyebrow">FRAUD &amp; MONITORING</p>
          <h1>Monitoring Events</h1>
          <p className="muted">Transactions are recorded here automatically, usually within a minute, and checked for unusual activity.</p>
        </div>
        <button className="btn btn-secondary" onClick={() => void list.refetch()} disabled={list.isFetching}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      <div className="p7-metrics">
        {[
          ["Processed", summary.PROCESSED ?? 0],
          ["Waiting", (summary.PENDING ?? 0) + (summary.PROCESSING ?? 0)],
          ["Failed", (summary.FAILED ?? 0) + (summary.DEAD_LETTER ?? 0)],
        ].map(([name, value]) => (
          <article className="portal-card p7-metric" key={name}><span>{name}</span><strong>{list.data ? value : "—"}</strong></article>
        ))}
      </div>

      <article className="portal-card p7-panel">
        <div className="p7-panel-head"><div><h2>Events</h2><p>{pagination.total} matching events, newest first</p></div></div>
        <form className="p7-filters" onSubmit={(e) => { e.preventDefault(); setSearch(term.trim()); setPage(1); }}>
          <label className="p7-search"><Search size={16} />
            <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Reference, account number or email, then Enter" />
          </label>
          <label style={{ fontSize: 11 }}>Status
            <select value={status} onChange={(e) => filterBy(setStatus)(e.target.value)}>
              <option value="">All</option>
              {STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
            </select>
          </label>
          <label style={{ fontSize: 11 }}>Type
            <select value={eventType} onChange={(e) => filterBy(setEventType)(e.target.value)}>
              <option value="">All</option>
              {TYPES.map((t) => <option key={t} value={t}>{label(t)}</option>)}
            </select>
          </label>
        </form>

        {list.isLoading ? <div className="p7-state p7-loading" role="status">Loading events…</div>
          : list.isError ? <div className="p7-state p7-error" role="alert">{errorText(list.error)}</div>
          : !events.length ? <div className="p7-state p7-empty">No events match. New transactions appear here automatically while the background worker is running.</div>
          : (
            <div className="p7-table-wrap">
              <table className="p7-table">
                <thead><tr><th>Time</th><th>Event</th><th>Amount</th><th>Customer</th><th>Status</th><th>Findings</th><th>Actions</th></tr></thead>
                <tbody>
                  {events.map((e) => (
                    <tr key={e.id}>
                      <td>{when(e.occurredAt)}</td>
                      <td>{label(e.eventType)}{e.payload?.type && <><br /><small className="muted">{label(e.payload.type)}</small></>}
                        {e.transaction && <><br /><small className="muted" title={e.transaction.reference}>{String(e.transaction.reference).slice(0, 17)}…</small></>}</td>
                      <td>{amountOf(e)}</td>
                      <td>{e.user?.name ?? "—"}{e.account && <><br /><small className="muted">{e.account.accountNumber}</small></>}</td>
                      <td><Status value={e.status} /></td>
                      <td>{e._count?.anomalyResults || e._count?.alerts ? `${e._count.anomalyResults} anomaly, ${e._count.alerts} alert` : "None"}</td>
                      <td>
                        <div className="button-row">
                          <button className="btn btn-secondary btn-sm" onClick={() => setSelected(e.id)}>View</button>
                          {canReprocess && e.status !== "PROCESSED" && e.status !== "PROCESSING" && (
                            <button className="btn btn-primary btn-sm" disabled={reprocess.isPending} onClick={() => reprocess.mutate(e.id)}>Reprocess</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

        {pagination.totalPages > 1 && (
          <div className="button-row">
            <button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span className="muted">Page {pagination.page} of {pagination.totalPages}</span>
            <button className="btn btn-secondary btn-sm" disabled={page >= pagination.totalPages} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        )}
      </article>

      {selected && (
        <div className="p7-modal-backdrop">
          <div className="p7-modal" role="dialog" aria-label="Event details" style={{ maxHeight: "85vh", overflowY: "auto" }}>
            <h2>Event details</h2>
            {detail.isLoading ? <p role="status">Loading…</p> : detail.isError ? <p role="alert">{errorText(detail.error)}</p> : item && (
              <>
                <p><strong>{label(item.eventType)}</strong> · <Status value={item.status} /></p>
                <p className="muted">{item.transaction?.reference ?? "No linked transaction"} · {amountOf(item)}<br />
                  Happened {when(item.occurredAt)}, processed {when(item.processedAt)}, attempts {item.attempts}</p>
                {item.lastError && <p role="alert">Last error: {item.lastError}</p>}
                <h3>Anomalies</h3>
                {item.anomalyResults?.length
                  ? <ul>{item.anomalyResults.map((a: Row) => <li key={a.id}><strong>{a.severity}</strong> — {a.explanation} (usual {Number(a.expectedValue).toFixed(2)}, this one {Number(a.observedValue).toFixed(2)})</li>)}</ul>
                  : <p className="muted">None found.</p>}
                <h3>Alerts</h3>
                {item.alerts?.length
                  ? <ul>{item.alerts.map((a: Row) => <li key={a.id}><strong>{a.severity}</strong> — {a.title} ({label(a.status)})</li>)}</ul>
                  : <p className="muted">No alert raised by this event.</p>}
              </>
            )}
            <div className="button-row"><button className="btn btn-secondary" onClick={() => setSelected("")}>Close</button></div>
          </div>
        </div>
      )}
    </section>
  );
}
