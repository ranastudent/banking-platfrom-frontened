import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "../../lib/api/apiClient";
import { Badge, Heading, Pager, QueryState, TextDialog, errorText, label, when, type Row } from "../risk/shared";

const DONE = ["APPROVED", "REJECTED", "CLOSED"];

export function AppealsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [target, setTarget] = useState<{ item: Row; next: string } | null>(null);
  const query = useQuery({
    queryKey: ["appeals", page, status],
    queryFn: async () => (await api.get("/admin/decision-appeals", { params: { page, limit: 10, ...(status && { status }) } })).data,
  });
  const review = useMutation({
    mutationFn: (comment: string) => api.post(`/admin/decision-appeals/${target!.item.id}/review`, { status: target!.next, ...(comment && { comment }) }),
    onSuccess: () => { toast.success("Appeal updated. The customer was notified."); setTarget(null); },
    onError: (e) => toast.error(errorText(e)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["appeals"] }),
  });
  const items: Row[] = query.data?.data ?? [];

  return (
    <section className="portal-content p7-content">
      <Heading title="Appeals" subtitle="Customers asking for a blocked transaction to be looked at again. Whoever blocked it cannot judge the appeal." />
      <div className="p7-filters">
        <select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All</option>{["SUBMITTED", "UNDER_REVIEW", ...DONE].map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </select>
      </div>
      <QueryState query={query} count={items.length} empty="No appeals." />
      {items.map((item) => (
        <article className="portal-card p7-panel" key={item.id} data-testid="appeal">
          <div className="p7-panel-head">
            <div>
              <h2>{item.caseReference}</h2>
              <p>{item.customer?.name} ({item.customer?.email}) · {when(item.createdAt)}</p>
              <p>{item.decisionExplanation?.customerTitle} · {item.decisionExplanation?.publicReference}</p>
            </div>
            <Badge value={item.status} />
          </div>
          <p><strong>{item.reason}</strong>{item.description ? ` — ${item.description}` : ""}</p>
          {item.reviewer && <p className="muted">{item.reviewer.name}: {item.reviewerComment ?? "no comment"}</p>}
          {item.viewerCanReview ? (
            <div className="button-row">
              {item.status === "SUBMITTED" && <button className="btn btn-secondary btn-sm" onClick={() => setTarget({ item, next: "UNDER_REVIEW" })}>Start review</button>}
              <button className="btn btn-primary btn-sm" onClick={() => setTarget({ item, next: "APPROVED" })}>Accept appeal</button>
              <button className="btn btn-secondary btn-sm" onClick={() => setTarget({ item, next: "REJECTED" })}>Decline appeal</button>
              <button className="btn btn-secondary btn-sm" onClick={() => setTarget({ item, next: "CLOSED" })}>Close</button>
            </div>
          ) : !DONE.includes(item.status) && <p className="muted">View only. A risk analyst who did not take part in the decision reviews this.</p>}
        </article>
      ))}
      <Pager page={page} totalPages={query.data?.pagination?.totalPages ?? 1} go={setPage} />
      {target && <TextDialog title={`${label(target.next)}: ${target.item.caseReference}`} field="Comment (optional)" submit="Save"
        busy={review.isPending} close={() => setTarget(null)} onSubmit={(c) => review.mutate(c)} />}
    </section>
  );
}
