import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { RefreshCw, Search } from "lucide-react";
import { api } from "../../lib/api/apiClient";
import {
  Badge, Factors, FreezeDialog, Heading, Pager, QueryState, TextDialog,
  errorText, label, money, unwrap, useStaffRole, useWrite, when, type Row,
} from "./shared";

const STATUSES = ["OPEN", "ACKNOWLEDGED", "INVESTIGATING", "ESCALATED", "RESOLVED", "FALSE_POSITIVE"];
const SEVERITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
const DONE = ["RESOLVED", "FALSE_POSITIVE"];

export function FraudAlertsPage() {
  const { canInvestigate, base } = useStaffRole();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [severity, setSeverity] = useState("");
  const [term, setTerm] = useState("");
  const [search, setSearch] = useState("");
  const [change, setChange] = useState<{ alert: Row; next: string } | null>(null);
  const [freeze, setFreeze] = useState("");
  const query = useQuery({
    queryKey: ["risk", "alerts", page, status, severity, search],
    queryFn: async () => (await api.get("/admin/fraud/alerts", {
      params: { page, limit: 10, ...(status && { status }), ...(severity && { severity }), ...(search && { search }) },
    })).data,
  });
  const write = useWrite(() => setChange(null));
  const openCase = useMutation({
    mutationFn: async (alertId: string) => unwrap(await api.post(`/admin/fraud/alerts/${alertId}/cases`)),
    onSuccess: (record: any) => navigate(`${base}/fraud/cases?case=${record.id}`),
    onError: (e) => toast.error(errorText(e)),
  });
  const items: Row[] = query.data?.data ?? [];
  const pagination = query.data?.pagination ?? { total: 0, limit: 10 };
  const filter = (set: (v: string) => void) => (v: string) => { set(v); setPage(1); };

  return (
    <section className="portal-content p7-content">
      <Heading title="Fraud Alerts" subtitle={`${pagination.total} alerts match, newest first.`}
        action={<button className="btn btn-secondary" onClick={() => void query.refetch()}><RefreshCw size={15} /> Refresh</button>} />
      <form className="p7-filters" onSubmit={(e) => { e.preventDefault(); setSearch(term.trim()); setPage(1); }}>
        <label className="p7-search"><Search size={16} />
          <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Name, email, account or reference, then Enter" />
        </label>
        <label style={{ fontSize: 11 }}>Status
          <select value={status} onChange={(e) => filter(setStatus)(e.target.value)}>
            <option value="">All</option>{STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
          </select>
        </label>
        <label style={{ fontSize: 11 }}>Severity
          <select value={severity} onChange={(e) => filter(setSeverity)(e.target.value)}>
            <option value="">All</option>{SEVERITIES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
      </form>
      <QueryState query={query} count={items.length} empty="No alerts match." />
      {items.map((a) => {
        const tx = a.transaction;
        const linked = a.caseLinks?.[0]?.fraudCase;
        const reasons: Row[] | undefined = tx?.riskAnalysis?.reasons;
        return (
          <article className="portal-card p7-panel" key={a.id} data-testid="fraud-alert">
            <div className="p7-panel-head">
              <div>
                <h2>{a.title}</h2>
                <p>{a.user?.name ?? "Unknown customer"}{a.account && ` · ${a.account.accountNumber}`}{tx && ` · ${money(tx.amount, tx.currencyCode)}`}
                  {tx?.destinationAccount && ` → ${tx.destinationAccount.user?.name ?? tx.destinationAccount.accountNumber}`}</p>
                <p className="muted">{a.description}</p>
                <p className="muted">{label(a.source)} · {when(a.createdAt)}{tx && ` · ${tx.reference}`}</p>
              </div>
              <div style={{ textAlign: "right" }}>
                <Badge value={a.severity} /> <Badge value={a.status} />
                {a.account?.status === "FROZEN" && <> <Badge value="FROZEN" /></>}
                {linked && <p className="muted">{linked.caseNumber}</p>}
              </div>
            </div>
            {reasons?.length ? <><p><strong>Risk score {tx.riskAnalysis.riskScore}/100</strong></p><Factors reasons={reasons} /></> : null}
            {canInvestigate && (
              <div className="button-row">
                {linked
                  ? <button className="btn btn-primary btn-sm" onClick={() => navigate(`${base}/fraud/cases?case=${linked.id}`)}>Open case</button>
                  : <button className="btn btn-primary btn-sm" disabled={openCase.isPending} onClick={() => openCase.mutate(a.id)}>Start a case</button>}
                {!DONE.includes(a.status) && ["INVESTIGATING", "ESCALATED", "RESOLVED", "FALSE_POSITIVE"].filter((n) => n !== a.status).map((next) => (
                  <button key={next} className="btn btn-secondary btn-sm" onClick={() => setChange({ alert: a, next })}>
                    {next === "INVESTIGATING" ? "Investigate" : next === "ESCALATED" ? "Escalate" : next === "RESOLVED" ? "Resolve" : "False positive"}
                  </button>
                ))}
                {a.account && <button className="btn btn-secondary btn-sm" onClick={() => setFreeze(a.account.accountNumber)}>Freeze account</button>}
              </div>
            )}
          </article>
        );
      })}
      <Pager page={page} totalPages={Math.ceil(pagination.total / pagination.limit)} go={setPage} />
      {change && (
        <TextDialog title={`Mark as ${label(change.next)}`} field="Note" min={5} submit="Save" busy={write.isPending}
          close={() => setChange(null)}
          onSubmit={(comment) => write.mutate({ url: `/admin/fraud/alerts/${change.alert.id}`, method: "patch", body: { status: change.next, comment }, message: "Alert updated." })} />
      )}
      {freeze && <FreezeDialog accountNumber={freeze} close={() => setFreeze("")} />}
    </section>
  );
}
