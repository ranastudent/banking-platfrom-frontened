import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api/apiClient";
import { errorText, label, unwrap, type Row } from "../risk/shared";

const dayLabel = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" });

/** Two small charts: transactions per day and per type. */
export function TrendCharts() {
  const query = useQuery({ queryKey: ["admin", "trends"], queryFn: async () => unwrap(await api.get("/admin/dashboard/trends")) });
  if (query.isLoading) return <p className="muted" role="status">Loading charts…</p>;
  if (query.isError) return <p role="alert">{errorText(query.error)}</p>;
  const daily: Row[] = query.data.daily;
  const byType: Row[] = [...query.data.byType].sort((a, b) => b.count - a.count);
  const top = Math.max(1, ...daily.map((d) => d.completed + d.other));
  const widest = Math.max(1, ...byType.map((t) => t.count));
  const total = daily.reduce((sum, d) => sum + d.completed + d.other, 0);

  return (
    <div className="trend-grid">
      <article className="portal-card p7-panel">
        <div className="p7-panel-head"><div><h2>Transactions per day</h2><p>Last {daily.length} days (UTC) · {total} in total · busiest day {total ? top : 0}</p></div></div>
        <div className="trend-legend"><span><i className="done" />Completed</span><span><i className="open" />Other (waiting, failed, cancelled)</span></div>
        <div className="trend-columns" role="img" aria-label={daily.map((d) => `${dayLabel(d.date)}: ${d.completed} completed, ${d.other} other`).join("; ")}>
          {daily.map((d) => (
            <div className="trend-column" key={d.date} tabIndex={0} data-tip={`${dayLabel(d.date)} · ${d.completed} completed, ${d.other} other`}>
              <div className="trend-stack">
                {d.other > 0 && <i className="open" style={{ height: `${(d.other / top) * 100}%` }} />}
                {d.completed > 0 && <i className="done" style={{ height: `${(d.completed / top) * 100}%` }} />}
              </div>
            </div>
          ))}
        </div>
        <div className="trend-axis"><span>{dayLabel(daily[0].date)}</span><span>{dayLabel(daily[daily.length - 1].date)}</span></div>
      </article>
      <article className="portal-card p7-panel">
        <div className="p7-panel-head"><div><h2>Transactions by type</h2><p>All time</p></div></div>
        {byType.length === 0 && <p className="muted">No transactions yet.</p>}
        {byType.map((t) => (
          <div className="trend-row" key={t.type}>
            <span>{label(t.type)}</span>
            <div><i className="done" style={{ width: `${(t.count / widest) * 100}%` }} /></div>
            <strong>{t.count}</strong>
          </div>
        ))}
      </article>
    </div>
  );
}
