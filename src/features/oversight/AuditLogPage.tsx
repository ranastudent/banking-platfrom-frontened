import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { api } from "../../lib/api/apiClient";
import { Heading, Pager, QueryState, errorText, label, unwrap, when, type Row } from "../risk/shared";

const EMPTY = { actor: "", action: "", entityType: "", from: "", to: "" };
const words = (key: string) => key.replace(/([a-z])([A-Z])/g, "$1 $2").replaceAll("_", " ").toLowerCase();
const show = (value: unknown): string =>
  value === null || value === undefined || value === "" ? "—"
    : typeof value === "boolean" ? (value ? "yes" : "no")
    : Array.isArray(value) ? value.map(show).join(", ")
    : typeof value === "object" ? Object.entries(value).map(([k, v]) => `${words(k)}: ${show(v)}`).join(", ")
    : String(value);

/** Turns the stored details into "what was before → what is now" lines. */
export function changesIn(metadata: unknown): { name: string; before?: string; after: string }[] {
  if (!metadata || typeof metadata !== "object") return [];
  const rest: Record<string, unknown> = { ...(metadata as Record<string, unknown>) };
  const lines: { name: string; before?: string; after: string }[] = [];
  const pair = (beforeKey: string, afterKey: string, name: string) => {
    if (!(beforeKey in rest) || !(afterKey in rest)) return;
    lines.push({ name: words(name), before: show(rest[beforeKey]), after: show(rest[afterKey]) });
    delete rest[beforeKey];
    delete rest[afterKey];
  };
  for (const key of Object.keys(rest)) {
    if (/^previous[A-Z]/.test(key)) {
      const name = key.slice(8);
      const plain = name[0].toLowerCase() + name.slice(1);
      pair(key, `new${name}`, plain);
      pair(key, plain, plain);
    } else if (key.endsWith("Before")) pair(key, `${key.slice(0, -6)}After`, key.slice(0, -6));
    else if (/^from[A-Z]/.test(key)) pair(key, `to${key.slice(4)}`, key.slice(4));
  }
  for (const [key, value] of Object.entries(rest)) lines.push({ name: words(key), after: show(value) });
  return lines;
}

export function AuditLogPage() {
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState(EMPTY);
  const [filters, setFilters] = useState(EMPTY);
  const [exporting, setExporting] = useState(false);
  // Whole days in the viewer's own time zone.
  const params = () => Object.fromEntries(Object.entries({
    ...filters,
    from: filters.from && new Date(`${filters.from}T00:00:00`).toISOString(),
    to: filters.to && new Date(`${filters.to}T23:59:59.999`).toISOString(),
  }).filter(([, value]) => value));
  const query = useQuery({
    queryKey: ["audit-log", page, filters],
    queryFn: async () => unwrap(await api.get("/admin/audit-logs", { params: { page, limit: 20, ...params() } })),
  });
  const rows: Row[] = query.data?.auditLogs ?? [];
  const apply = (e: FormEvent) => { e.preventDefault(); setFilters(draft); setPage(1); };
  const download = async () => {
    setExporting(true);
    try {
      const response = await api.get("/admin/audit-logs/export", { params: params(), responseType: "blob" });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setExporting(false);
    }
  };
  const field = (key: keyof typeof EMPTY, title: string, type = "text", placeholder = "") => (
    <label style={{ fontSize: 11 }}>{title}
      <input type={type} value={draft[key]} placeholder={placeholder} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
    </label>
  );

  return (
    <section className="portal-content p7-content">
      <Heading eyebrow="AUDIT & COMPLIANCE" title="Audit Logs" subtitle={`${query.data?.pagination?.total ?? "…"} records match, newest first.`}
        action={<div className="button-row">
          <button className="btn btn-secondary" onClick={() => void query.refetch()}><RefreshCw size={15} /> Refresh</button>
          <button className="btn btn-primary" disabled={exporting} onClick={() => void download()}><Download size={15} /> {exporting ? "Preparing…" : "Export CSV"}</button>
        </div>} />
      <form className="p7-filters" onSubmit={apply}>
        {field("actor", "Person", "text", "Name or email")}
        {field("action", "Action", "text", "e.g. ROLE_CHANGED")}
        {field("entityType", "Record type", "text", "e.g. USER")}
        {field("from", "From", "date")}
        {field("to", "To", "date")}
        <div className="button-row">
          <button className="btn btn-primary btn-sm">Apply</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setDraft(EMPTY); setFilters(EMPTY); setPage(1); }}>Reset</button>
        </div>
      </form>
      <QueryState query={query} count={rows.length} empty="No records match." />
      {rows.length > 0 && <article className="portal-card p7-panel"><div className="p7-table-wrap"><table className="p7-table audit-table">
        <thead><tr><th>Time</th><th>Who</th><th>Action</th><th>Record</th><th>Changes</th></tr></thead>
        <tbody>{rows.map((row) => (
          <tr key={row.id}>
            <td>{when(row.createdAt)}</td>
            <td><strong>{row.user?.name ?? "System"}</strong>{row.user && <><br /><small>{row.user.email} · {label(row.user.role)}</small></>}</td>
            <td><strong>{label(row.action)}</strong>{row.success === false && <><br /><small>Failed: {row.failureReason}</small></>}</td>
            <td>{label(row.entityType)}<br /><small title={row.entityId}>{row.entityId ? `${String(row.entityId).slice(0, 8)}…` : ""}</small></td>
            <td className="audit-changes">
              {row.description && <div>{row.description}</div>}
              {changesIn(row.metadata).filter((c) => !(row.action === "DATA_VIEWED" && c.name === "path")).map((c) => (
                <div key={c.name}><span className="muted">{c.name}: </span>{c.before !== undefined && <>{c.before} → </>}<strong>{c.after}</strong></div>
              ))}
            </td>
          </tr>
        ))}</tbody>
      </table></div></article>}
      <Pager page={page} totalPages={query.data?.pagination?.totalPages ?? 1} go={setPage} />
    </section>
  );
}
