import { REASONS } from "../admin/pages/FraudModelResults";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { api } from "../../lib/api/apiClient";
import {
  Badge, Factors, FreezeDialog, Heading, Pager, QueryState, TextDialog,
  label, money, unwrap, useStaffRole, useWrite, when, type Row,
} from "./shared";

const WHO: Record<string, string> = {
  ANALYST: "Analyst or admin can decide",
  ADMIN: "Needs admin approval",
  SUPER_ADMIN: "Needs super admin approval",
};
type Pending = { item: Row; kind: "decide" | "recommend"; value: "APPROVED" | "REJECTED" };

export function RiskReviewsPage() {
  const { canInvestigate } = useStaffRole();
  const [status, setStatus] = useState<"PENDING" | "DECIDED">("PENDING");
  const [page, setPage] = useState(1);
  const [action, setAction] = useState<Pending | null>(null);
  const [freeze, setFreeze] = useState("");
  const query = useQuery({
    queryKey: ["risk", "reviews", status, page],
    queryFn: async () => unwrap(await api.get("/admin/risk-reviews", { params: { status, page, limit: 10 } })),
  });
  const write = useWrite(() => setAction(null));
  const items: Row[] = query.data?.items ?? [];

  const submit = (comment: string) => {
    if (!action) return;
    const { item, kind, value } = action;
    write.mutate(kind === "decide"
      ? { url: `/admin/risk-reviews/${item.id}/decision`, body: { decision: value, ...(comment && { comment }) }, message: "Decision saved." }
      : { url: `/admin/risk-reviews/${item.id}/recommendation`, body: { recommendation: value, comment }, message: "Recommendation sent." });
  };
  const word = (value: string) => (value === "APPROVED" ? "release" : "reject");

  return (
    <section className="portal-content p7-content">
      <Heading title="Risk Reviews" subtitle="Transfers held before any money moved."
        action={<button className="btn btn-secondary" onClick={() => void query.refetch()}><RefreshCw size={15} /> Refresh</button>} />
      <div className="button-row">
        {(["PENDING", "DECIDED"] as const).map((s) => (
          <button key={s} className={`btn btn-sm ${status === s ? "btn-primary" : "btn-secondary"}`} onClick={() => { setStatus(s); setPage(1); }}>
            {s === "PENDING" ? "Waiting" : "Decided"}
          </button>
        ))}
      </div>
      <QueryState query={query} count={items.length} empty={status === "PENDING" ? "No transfers are waiting for review." : "No decisions yet."} />
      {items.map((item) => {
        const tx = item.transaction;
        const sender = tx.sourceAccount;
        const receiver = tx.destinationAccount;
        const external = tx.type === "EXTERNAL_TRANSFER";
        return (
          <article className="portal-card p7-panel" key={item.id} data-testid="risk-review">
            <div className="p7-panel-head">
              <div>
                <h2>{money(tx.amount, tx.currencyCode)}</h2>
                <p>{sender?.user?.name ?? "Unknown sender"} ({sender?.accountNumber ?? "—"}) → {receiver?.user?.name ?? (external ? "External recipient" : "—")}{receiver ? ` (${receiver.accountNumber})` : ""}</p>
                <p className="muted">{tx.reference} · {label(tx.type)} · held {when(item.analyzedAt)}</p>
              </div>
              <div style={{ textAlign: "right" }}>
                <strong>Risk score {item.riskScore}/100</strong><br /><Badge value={item.riskLevel} />{" "}
                {item.reviewStatus !== "PENDING" && <Badge value={item.reviewStatus} />}
                {sender?.status === "FROZEN" && <Badge value="FROZEN" />}
                {status === "PENDING" && <p className="muted">{WHO[item.requiredRole]}</p>}
              </div>
            </div>
            <Factors reasons={item.reasons} />
            {item.modelScore && <ModelScore score={item.modelScore} />}
            {item.recommendations?.map((r: Row) => (
              <p key={r.id} className="risk-line">Analyst <strong>{r.analyst.name}</strong> recommends <Badge value={r.recommendation} /> — {r.comment} <span className="muted">({when(r.createdAt)})</span></p>
            ))}
            {item.reviews?.map((r: Row) => (
              <p key={r.id} className="risk-line"><strong>{r.reviewer.name}</strong> ({label(r.reviewer.role)}) decided <Badge value={r.decision} />{r.comment ? ` — ${r.comment}` : ""} <span className="muted">({when(r.createdAt)})</span></p>
            ))}
            {external && item.viewerCanDecide && <p className="muted">Releasing an external transfer does not send money; the customer has to submit it again.</p>}
            <div className="button-row">
              {item.viewerCanDecide && <>
                <button className="btn btn-primary btn-sm" onClick={() => setAction({ item, kind: "decide", value: "APPROVED" })}>Release</button>
                <button className="btn btn-secondary btn-sm" onClick={() => setAction({ item, kind: "decide", value: "REJECTED" })}>Reject</button>
              </>}
              {item.viewerCanRecommend && <>
                <button className="btn btn-secondary btn-sm" onClick={() => setAction({ item, kind: "recommend", value: "APPROVED" })}>Recommend release</button>
                <button className="btn btn-secondary btn-sm" onClick={() => setAction({ item, kind: "recommend", value: "REJECTED" })}>Recommend rejection</button>
              </>}
              {canInvestigate && sender && <button className="btn btn-secondary btn-sm" onClick={() => setFreeze(sender.accountNumber)}>Freeze sender account</button>}
            </div>
          </article>
        );
      })}
      <Pager page={page} totalPages={query.data?.pagination?.totalPages ?? 1} go={setPage} />
      {action && (
        <TextDialog
          title={`${action.kind === "decide" ? "Confirm" : "Recommend"}: ${word(action.value)} ${money(action.item.transaction.amount, action.item.transaction.currencyCode)}`}
          hint={action.kind === "decide" ? (action.value === "APPROVED" ? "Releasing completes the transfer." : "Rejecting cancels the transfer. No money moves.") : "An admin will see your recommendation and decide."}
          field={action.kind === "decide" ? "Note (optional)" : "Why?"} min={action.kind === "decide" ? 0 : 5}
          submit={action.kind === "decide" ? (action.value === "APPROVED" ? "Release transfer" : "Reject transfer") : "Send recommendation"}
          busy={write.isPending} close={() => setAction(null)} onSubmit={submit}
        />
      )}
      {freeze && <FreezeDialog accountNumber={freeze} close={() => setFreeze("")} />}
    </section>
  );
}

/** The fraud model runs in shadow mode: its score is shown for comparison and decides nothing. */
function ModelScore({ score }: { score: Row }) {
  const reasons = (score.reasons ?? []).map((r: Row) => REASONS[r.feature] ?? r.feature).filter(Boolean);
  return (
    <p className="risk-line" data-testid="model-score">
      Fraud model ({score.modelName}): <strong>{Number(score.probability).toFixed(3)}</strong>{" "}
      <Badge value={score.flagged ? "FLAGGED" : "PASSED"} />
      {reasons.length > 0 && <> · {reasons.join(", ")}</>}
      <span className="muted"> · for comparison only; the decision is yours</span>
    </p>
  );
}
