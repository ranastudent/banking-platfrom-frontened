import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "../../lib/api/apiClient";
import { Badge, Heading, Pager, QueryState, TextDialog, errorText, label, money, useStaffRole, when, type Row } from "../risk/shared";

export function IncidentsPage() {
  const { canInvestigate } = useStaffRole();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [target, setTarget] = useState<{ item: Row; next: string } | null>(null);
  const query = useQuery({
    queryKey: ["incidents", page, status],
    queryFn: async () => (await api.get("/admin/security-incidents", { params: { page, limit: 10, ...(status && { status }) } })).data,
  });
  const update = useMutation({
    mutationFn: (description: string) => api.patch(`/admin/security-incidents/${target!.item.id}`, { status: target!.next, ...(description && { description }) }),
    onSuccess: () => { toast.success("Incident updated."); setTarget(null); },
    onError: (e) => toast.error(errorText(e)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["incidents"] }),
  });
  const items: Row[] = query.data?.data ?? [];

  return (
    <section className="portal-content p7-content">
      <Heading title="Security Incidents" subtitle={canInvestigate ? "Payments customers say they did not make." : "View only. A risk analyst investigates these."} />
      <div className="p7-filters">
        <select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All</option>{["OPEN", "INVESTIGATING", "RESOLVED", "CLOSED"].map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </select>
      </div>
      <QueryState query={query} count={items.length} empty="No security incidents." />
      {items.map((item) => (
        <article className="portal-card p7-panel" key={item.id} data-testid="incident">
          <div className="p7-panel-head">
            <div>
              <h2>{item.incidentReference}</h2>
              <p>{item.customer?.name} ({item.customer?.email}) · {when(item.createdAt)}</p>
              <p>{money(item.transaction?.amount, item.transaction?.currencyCode)} · {label(item.transaction?.type)} · {item.transaction?.reference}</p>
            </div>
            <Badge value={item.status} />
          </div>
          {item.description && <p>{item.description}</p>}
          {item.internalNotes && <p className="muted">Notes: {item.internalNotes}</p>}
          {canInvestigate && item.status !== "CLOSED" && (
            <div className="button-row">
              {["INVESTIGATING", "RESOLVED", "CLOSED"].filter((s) => s !== item.status).map((next) => (
                <button key={next} className="btn btn-secondary btn-sm" onClick={() => setTarget({ item, next })}>
                  {next === "INVESTIGATING" ? "Investigate" : next === "RESOLVED" ? "Resolve" : "Close"}
                </button>
              ))}
            </div>
          )}
        </article>
      ))}
      <Pager page={page} totalPages={query.data?.pagination?.totalPages ?? 1} go={setPage} />
      {target && <TextDialog title={`${label(target.next)}: ${target.item.incidentReference}`} field="Internal note (optional)" submit="Save"
        busy={update.isPending} close={() => setTarget(null)} onSubmit={(t) => update.mutate(t)} />}
    </section>
  );
}
