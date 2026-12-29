import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "../../../lib/api/apiClient";
import { unwrapApiData } from "../../../lib/api/apiTypes";
import { normalizeApiError } from "../../../lib/api/apiError";

type Decision = "APPROVED" | "REJECTED";
type HeldTransfer = {
  id: string;
  reference: string;
  type: string;
  amount: string;
  currencyCode: string;
  createdAt: string;
  expiresAt?: string | null;
  sourceAccount?: { accountNumber: string; user?: { name?: string; email?: string } } | null;
  destinationAccount?: { accountNumber: string } | null;
  canDecide?: boolean;
};
type Queue = {
  transactions: HeldTransfer[];
  pagination: { page: number; totalPages: number; total: number };
};

const errorText = (error: unknown) => normalizeApiError(error).message;
const dateText = (value?: string | null) => (value ? new Date(value).toLocaleString() : "—");

export function AdminTransferApprovalsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState<{ row: HeldTransfer; decision: Decision } | null>(null);
  const [comment, setComment] = useState("");

  const list = useQuery({
    queryKey: ["admin", "transfer-approvals", page],
    queryFn: async () =>
      unwrapApiData<Queue>(await api.get("/admin/approvals/transfers/daily-limit", { params: { page, limit: 20 } })),
  });

  const close = () => { setTarget(null); setComment(""); };

  const decide = useMutation({
    mutationFn: async ({ row, decision }: { row: HeldTransfer; decision: Decision }) => {
      await api.post(`/admin/approvals/transfers/${row.id}/decision`, { decision, comment: comment.trim() });
    },
    onSuccess: (_data, { decision }) => {
      toast.success(decision === "APPROVED" ? "Transfer approved and sent." : "Transfer rejected. The held money was released.");
      close();
    },
    onError: (error) => toast.error(errorText(error)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["admin"] }),
  });

  const rows = list.data?.transactions ?? [];
  const totalPages = list.data?.pagination.totalPages ?? 0;
  const verb = target?.decision === "APPROVED" ? "Approve" : "Reject";

  return (
    <section className="portal-content p7-content">
      <div className="p7-heading">
        <div>
          <p className="eyebrow">ADMINISTRATION</p>
          <h1>Transfer Approvals</h1>
          <p className="muted">Transfers above the daily limit. The money stays locked until you approve or reject.</p>
        </div>
      </div>

      <article className="portal-card p7-panel">
        <div className="p7-panel-head">
          <div>
            <h2>Waiting for approval</h2>
            <p>{list.data ? `Records: ${list.data.pagination.total}` : ""}</p>
          </div>
        </div>
        {list.isLoading ? (
          <p className="muted" role="status">Loading transfers…</p>
        ) : list.isError ? (
          <p role="alert">{errorText(list.error)} <button className="btn btn-secondary btn-sm" onClick={() => void list.refetch()}>Retry</button></p>
        ) : rows.length === 0 ? (
          <p className="muted">No transfers are waiting for approval.</p>
        ) : (
          <div className="p7-table-wrap">
            <table className="p7-table">
              <thead>
                <tr><th>Reference</th><th>Customer</th><th>From → To</th><th>Amount</th><th>Requested</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.reference}</td>
                    <td>{row.sourceAccount?.user?.name ?? "—"}<br /><small>{row.sourceAccount?.user?.email}</small></td>
                    <td>{row.sourceAccount?.accountNumber ?? "—"} → {row.destinationAccount?.accountNumber ?? "External"}</td>
                    <td>{row.amount} {row.currencyCode}</td>
                    <td>{dateText(row.createdAt)}{row.expiresAt && <><br /><small>Expires {dateText(row.expiresAt)}</small></>}</td>
                    <td>
                      {row.canDecide === false ? (
                        <small>Super Admin only (large amount)</small>
                      ) : (
                        <>
                          <button className="btn btn-primary btn-sm" onClick={() => { setTarget({ row, decision: "APPROVED" }); setComment(""); }}>Approve</button>{" "}
                          <button className="btn btn-secondary btn-sm" onClick={() => { setTarget({ row, decision: "REJECTED" }); setComment(""); }}>Reject</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {totalPages > 1 && (
          <p>
            <button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>{" "}
            Page {page} of {totalPages}{" "}
            <button className="btn btn-secondary btn-sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
          </p>
        )}
      </article>

      {target && (
        <div className="p7-modal-backdrop">
          <form className="p7-modal" role="dialog" aria-modal="true" onSubmit={(event) => { event.preventDefault(); decide.mutate(target); }}>
            <h2>{verb} transfer</h2>
            <p>{target.row.reference} · {target.row.amount} {target.row.currencyCode} · {target.row.sourceAccount?.user?.name}</p>
            <label>Comment (required)
              <input autoFocus required minLength={3} maxLength={1000} value={comment} onChange={(event) => setComment(event.target.value)} />
            </label>
            <div className="button-row">
              <button type="button" className="btn btn-secondary" disabled={decide.isPending} onClick={close}>Cancel</button>
              <button className="btn btn-primary" disabled={decide.isPending || comment.trim().length < 3}>{decide.isPending ? "Saving…" : `Confirm: ${verb}`}</button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
