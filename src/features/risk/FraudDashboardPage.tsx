import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { api } from "../../lib/api/apiClient";
import { Badge, Heading, QueryState, label, unwrap, useStaffRole, when, type Row } from "./shared";

const count = (rows: Row[], keep: (row: Row) => boolean = () => true) =>
  rows.filter(keep).reduce((sum, row) => sum + row._count._all, 0);
const OPEN_ALERT = (r: Row) => !["RESOLVED", "FALSE_POSITIVE"].includes(r.status);
const OPEN_CASE = (r: Row) => !["RESOLVED", "CLOSED"].includes(r.status);

function Breakdown({ title, rows, field }: { title: string; rows: Row[]; field: string }) {
  const max = Math.max(1, ...rows.map((r) => r._count._all));
  return (
    <article className="portal-card p7-panel">
      <h2>{title}</h2>
      {!rows.length && <p className="muted">Nothing in this period.</p>}
      {rows.map((r) => (
        <div key={r[field]} style={{ margin: "10px 0" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11 }}>
            <span>{label(r[field])}</span><strong>{r._count._all}</strong>
          </div>
          <div className="bar-grow" style={{ height: 7, borderRadius: 4, background: "rgba(127,127,127,.18)", marginTop: 4 }}>
            <div className="bar-grow" style={{ height: 7, borderRadius: 4, width: `${(r._count._all / max) * 100}%`, background: "#d97706" }} />
          </div>
        </div>
      ))}
    </article>
  );
}

export function FraudDashboardPage() {
  const { base } = useStaffRole();
  const query = useQuery({ queryKey: ["risk", "dashboard"], queryFn: async () => unwrap(await api.get("/admin/fraud/dashboard")) });
  const d: Row | undefined = query.data;
  const day = (v: string) => new Date(v).toLocaleDateString();

  return (
    <section className="portal-content p7-content">
      <Heading title="Fraud Dashboard" subtitle={d ? `${day(d.period.from)} to ${day(d.period.to)} (last 30 days)` : "Last 30 days"}
        action={<button className="btn btn-secondary" onClick={() => void query.refetch()}><RefreshCw size={15} /> Refresh</button>} />
      <QueryState query={query} count={d ? 1 : 0} empty="No data." />
      {d && <>
        <div className="p7-metrics">
          {([
            ["Alerts", count(d.alertsByStatus), "Raised in this period"],
            ["Open alerts", count(d.alertsByStatus, OPEN_ALERT), "Not resolved or cleared"],
            ["High or critical", count(d.alertsBySeverity, (r) => ["HIGH", "CRITICAL"].includes(r.severity)), "Alerts by severity"],
            ["Cases", count(d.casesByStatus), "Opened in this period"],
            ["Open cases", count(d.casesByStatus, OPEN_CASE), "Still being worked on"],
            ["Model predictions", d.modelPredictionCount, d.modelPredictionCount ? "Scored by the model" : "No ML model connected yet"],
          ] as const).map(([name, value, hint]) => (
            <article className="portal-card p7-metric" key={name}><span>{name}</span><strong>{value}</strong><small>{hint}</small></article>
          ))}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14 }}>
          <Breakdown title="Alerts by status" rows={d.alertsByStatus} field="status" />
          <Breakdown title="Alerts by severity" rows={d.alertsBySeverity} field="severity" />
          <Breakdown title="Cases by status" rows={d.casesByStatus} field="status" />
        </div>
        <article className="portal-card p7-panel">
          <div className="p7-panel-head"><h2>Recent alerts</h2><Link className="btn btn-secondary btn-sm" to={`${base}/fraud/alerts`}>All alerts</Link></div>
          {!d.recentAlerts.length ? <p className="muted">No alerts in this period.</p> : (
            <div className="p7-table-wrap">
              <table className="p7-table">
                <thead><tr><th>Time</th><th>Alert</th><th>Source</th><th>Severity</th><th>Status</th></tr></thead>
                <tbody>
                  {d.recentAlerts.map((a: Row) => (
                    <tr key={a.id}>
                      <td>{when(a.createdAt)}</td><td>{a.title}</td><td>{label(a.source)}</td>
                      <td><Badge value={a.severity} /></td><td><Badge value={a.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>
      </>}
    </section>
  );
}
