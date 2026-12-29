import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../../lib/api/apiClient";
import { errorText, money, unwrap, when, type Row } from "../../risk/shared";

const share = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "0%");
const score = (value: number) => (value < 0.001 ? "<0.001" : value.toFixed(3));
/** Plain words for the model's top features ("amount_ratio_24h" → "Larger than recent ones"). */
export const REASONS: Record<string, string> = {
  amount_log: "Amount", txn_count_1h: "Many in one hour", amount_sum_1h: "Money moved in one hour",
  txn_count_24h: "Many in 24 hours", amount_ratio_24h: "Larger than recent ones", night: "Night time",
  seconds_since_last: "Soon after the last one",
};

function Transactions({ rows, empty }: { rows: Row[]; empty: string }) {
  if (!rows.length) return <p className="muted">{empty}</p>;
  return (
    <div className="p7-table-wrap">
      <table className="p7-table">
        <thead><tr><th>Transaction</th><th>Amount</th><th>Model score</th><th>Model</th><th>Rules</th><th>Why the score is up</th><th>Scored</th></tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>{row.reference ?? "—"}</td>
              <td>{money(row.amount, row.currencyCode)}</td>
              <td>{score(row.probability)}</td>
              <td>{row.modelFlagged ? "Flagged" : "Passed"}</td>
              <td>{row.rulesScore == null ? "Not checked" : row.rulesHeld ? `Held (${row.rulesScore})` : `Passed (${row.rulesScore})`}</td>
              <td>{row.reasons.map((r: Row) => REASONS[r.feature] ?? r.feature).join(", ") || "—"}</td>
              <td>{when(row.predictedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function FraudModelResults({ models }: { models: Row[] }) {
  const [chosen, setChosen] = useState("");
  const modelId = chosen || (models.find((m) => m.status === "DEPLOYED") ?? models[0])?.id || "";
  const service = useQuery({ queryKey: ["admin", "fraud-model-service"], queryFn: async () => unwrap(await api.get("/admin/fraud-models/service")), refetchInterval: 30_000 });
  const results = useQuery({
    queryKey: ["admin", "fraud-model-results", modelId],
    enabled: Boolean(modelId),
    queryFn: async () => unwrap(await api.get(`/admin/fraud-models/${modelId}/results`)),
    refetchInterval: 15_000,
  });
  const data = results.data;
  const status = !service.data ? "Checking the scoring service…"
    : !service.data.configured ? "No scoring service is configured."
    : !service.data.reachable ? "The scoring service is not answering. Transactions continue as usual."
    : `Scoring service is running: ${service.data.model.modelName} (${service.data.model.modelVersion}).`;
  const largest = Math.max(1, ...(data?.distribution ?? []).map((d: Row) => d.count));

  return (
    <article className="portal-card p7-panel" style={{ marginTop: 16 }}>
      <div className="p7-panel-head">
        <div>
          <h2>Shadow results</h2>
          <p>The model only gives a score. It never holds money, raises an alert or notifies a customer. {status}</p>
        </div>
        {models.length > 1 && (
          <select aria-label="Model shown" value={modelId} onChange={(e) => setChosen(e.target.value)}>
            {models.map((m) => <option key={m.id} value={m.id}>{m.name} {m.version} ({m.status})</option>)}
          </select>
        )}
      </div>
      {!modelId ? <p className="muted">Register and deploy a model to see its results.</p>
        : results.isLoading ? <div className="p7-state p7-loading" role="status">Loading…</div>
        : results.isError ? <div className="p7-state p7-error" role="alert">{errorText(results.error)}</div>
        : data && (
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 18 }}>
            <p>
              <strong>{data.total}</strong> transactions scored · <strong>{data.flagged}</strong> flagged ({share(data.flagged, data.examined)}) ·{" "}
              <strong>{data.failures.count}</strong> failed · typical time {data.latencyMs.p50 ?? "—"} ms (slowest 5%: {data.latencyMs.p95 ?? "—"} ms)
              {data.total > data.examined && <span className="muted"> · figures below use the latest {data.examined}</span>}
            </p>
            {data.failures.recent.length > 0 && (
              <div>
                <h3>Recent failures</h3>
                {data.failures.recent.map((f: Row) => <p key={f.createdAt} className="muted">{when(f.createdAt)} · {f.reason}</p>)}
              </div>
            )}
            <div className="trend-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(280px, 100%), 1fr))" }}>
              <div>
                <h3>Model scores</h3>
                {data.distribution.map((d: Row) => (
                  <div key={d.label} style={{ display: "grid", gridTemplateColumns: "110px 1fr 40px", gap: 8, alignItems: "center", fontSize: 12, marginTop: 8 }}>
                    <span>{d.label}</span>
                    <span style={{ height: 12 }}><span style={{ display: "block", height: 12, borderRadius: "0 4px 4px 0", width: `${(d.count / largest) * 100}%`, background: "var(--chart-done)" }} /></span>
                    <strong>{d.count}</strong>
                  </div>
                ))}
              </div>
              <div>
                <h3>Rules and model side by side</h3>
                <div className="p7-table-wrap"><table className="p7-table">
                  <thead><tr><th></th><th>Model flagged</th><th>Model passed</th></tr></thead>
                  <tbody>
                    <tr><th>Rules held</th><td>{data.comparison.both}</td><td>{data.comparison.rulesOnly}</td></tr>
                    <tr><th>Rules did not hold</th><td>{data.comparison.modelOnly}</td><td>{data.comparison.neither}</td></tr>
                  </tbody>
                </table></div>
                <h3 style={{ marginTop: 14 }}>Against what people decided</h3>
                <div className="p7-table-wrap"><table className="p7-table">
                  <thead><tr><th>Final outcome</th><th>Count</th><th>Model flagged</th><th>Rules held</th></tr></thead>
                  <tbody>
                    {data.outcomes.map((o: Row) => (
                      <tr key={o.outcome}>
                        <th>{o.outcome === "BAD" ? "Rejected or reported" : "Released at review"}</th>
                        <td>{o.total}</td><td>{o.modelFlagged}</td><td>{o.rulesHeld}</td>
                      </tr>
                    ))}
                  </tbody>
                </table></div>
              </div>
            </div>
            <div style={{ minWidth: 0 }}><h3>Where rules and model disagree</h3><Transactions rows={data.disagreements} empty="No disagreements yet." /></div>
            <div><h3>Latest scores</h3><Transactions rows={data.recent} empty="Nothing scored yet. Only money going out is scored." /></div>
          </div>
        )}
    </article>
  );
}
