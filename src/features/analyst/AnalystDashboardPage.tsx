import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { api } from "../../lib/api/apiClient";

const unwrap = (r: any) => r?.data?.data ?? r?.data;
const rowsOf = (d: any): any[] => (Array.isArray(d) ? d : d?.items ?? d?.alerts ?? d?.cases ?? []);
const CLOSED = ["RESOLVED", "CLOSED", "FALSE_POSITIVE"];

export function AnalystDashboardPage() {
  const reviews = useQuery({ queryKey: ["analyst", "reviews"], queryFn: async () => unwrap(await api.get("/admin/risk-reviews", { params: { page: 1, limit: 1 } })) });
  const alerts = useQuery({ queryKey: ["analyst", "alerts"], queryFn: async () => unwrap(await api.get("/admin/fraud/alerts", { params: { page: 1, limit: 100 } })) });
  const cases = useQuery({ queryKey: ["analyst", "cases"], queryFn: async () => unwrap(await api.get("/admin/fraud/cases")) });
  const events = useQuery({ queryKey: ["analyst", "events"], queryFn: async () => unwrap(await api.get("/admin/monitoring/events", { params: { page: 1, limit: 1 } })) });

  const freezes = useQuery({ queryKey: ["analyst", "freezes"], queryFn: async () => unwrap(await api.get("/admin/account-freezes", { params: { page: 1, limit: 1 } })) });

  const open = (data: any) => rowsOf(data).filter((x) => !CLOSED.includes(x.status)).length;
  const summary = events.data?.summary ?? {};
  const cards = [
    ["Held transfers to review", reviews.data?.pagination?.total, "/analyst/risk-reviews"],
    ["Open alerts", alerts.data && open(alerts.data), "/analyst/fraud/alerts"],
    ["Open cases", cases.data && open(cases.data), "/analyst/fraud/cases"],
    ["Failed monitoring events", events.data && (summary.FAILED ?? 0) + (summary.DEAD_LETTER ?? 0), "/analyst/monitoring"],
    ["Freeze requests waiting", freezes.data?.pending, "/analyst/account-freezes"],
  ] as const;
  const queries = [reviews, alerts, cases, events, freezes];

  return (
    <section className="portal-content p7-content">
      <div className="p7-heading">
        <div>
          <p className="eyebrow">RISK OPERATIONS</p>
          <h1>Analyst Dashboard</h1>
          <p className="muted">Work waiting for investigation.</p>
        </div>
        <button className="btn btn-secondary" onClick={() => queries.forEach((q) => void q.refetch())}><RefreshCw size={15} /> Refresh</button>
      </div>
      {queries.some((q) => q.isError) && <div className="p7-state p7-error" role="alert">Some figures could not be loaded. Try Refresh.</div>}
      <div className="p7-metrics">
        {cards.map(([name, value, to]) => (
          <Link className="portal-card p7-metric" key={name} to={to}><span>{name}</span><strong>{value ?? "—"}</strong><small>Open list</small></Link>
        ))}
      </div>
      <p className="p7-note">You can decide smaller held transfers yourself. For larger ones, send a recommendation; an admin decides.</p>
    </section>
  );
}
