import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "../../lib/api/apiClient";
import { Badge, Heading, Pager, QueryState, TextDialog, errorText, label, unwrap, when, type Row } from "../risk/shared";

export function ChangeRequestsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState<{ item: Row; decision: "APPROVED" | "REJECTED" } | null>(null);
  const query = useQuery({
    queryKey: ["change-requests", page],
    queryFn: async () => unwrap(await api.get("/admin/change-requests", { params: { page, limit: 10 } })),
  });
  const decide = useMutation({
    mutationFn: (comment: string) => api.post(`/admin/change-requests/${target!.item.id}/decision`, { decision: target!.decision, ...(comment && { comment }) }),
    onSuccess: () => { toast.success(target!.decision === "APPROVED" ? "Approved and applied." : "Request closed. Nothing was changed."); setTarget(null); },
    onError: (e) => toast.error(errorText(e)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["change-requests"] }),
  });
  const items: Row[] = query.data?.requests ?? [];

  return (
    <section className="portal-content p7-content">
      <Heading eyebrow="TWO-PERSON APPROVAL" title="Change Approvals" subtitle="Disabling a currency, moving treasury money and changing a fraud model wait here for a second admin." />
      <QueryState query={query} count={items.length} empty="No change requests yet." />
      {items.map((item) => (
        <article className="portal-card p7-panel" key={item.id} data-testid="change-request">
          <div className="p7-panel-head">
            <div>
              <h2>{item.summary}</h2>
              <p>{label(item.type)} · asked by {item.requestedBy?.name} on {when(item.createdAt)}</p>
              {item.reviewedBy && <p>{label(item.status)} by {item.reviewedBy.name} on {when(item.reviewedAt)}{item.reviewComment ? ` — ${item.reviewComment}` : ""}</p>}
            </div>
            <Badge value={item.status} />
          </div>
          {item.status === "PENDING" && (
            <div className="button-row">
              {item.canApprove && <button className="btn btn-primary btn-sm" onClick={() => setTarget({ item, decision: "APPROVED" })}>Approve</button>}
              {item.canReject && <button className="btn btn-secondary btn-sm" onClick={() => setTarget({ item, decision: "REJECTED" })}>Reject / cancel</button>}
              {!item.canApprove && <span className="muted">Waiting for another admin.</span>}
            </div>
          )}
        </article>
      ))}
      <Pager page={page} totalPages={query.data?.pagination?.totalPages ?? 1} go={setPage} />
      {target && <TextDialog title={`${target.decision === "APPROVED" ? "Approve" : "Reject"}: ${target.item.summary}`} field="Note (optional)"
        submit={target.decision === "APPROVED" ? "Approve and apply" : "Close request"} busy={decide.isPending} close={() => setTarget(null)} onSubmit={(c) => decide.mutate(c)} />}
    </section>
  );
}
