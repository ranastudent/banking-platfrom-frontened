import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "../../../lib/api/apiClient";
import { unwrapApiData } from "../../../lib/api/apiTypes";
import { normalizeApiError } from "../../../lib/api/apiError";
import { useAuth } from "../../../app/providers/AuthProvider";

type Queue = "PENDING" | "PROCESSING";
type Action = "approve" | "reject" | "complete" | "fail";

type Withdrawal = {
  id: string;
  reference: string;
  amount: string;
  currencyCode: string;
  createdAt: string;
  expiresAt?: string | null;
  metadata?: { payoutStatus?: string } | null;
  canDecide?: boolean;
  sourceAccount?: { accountNumber: string; user?: { name?: string; email?: string } } | null;
};
type WithdrawalList = {
  withdrawals: Withdrawal[];
  pagination: { page: number; totalPages: number; total: number };
};

const ACTIONS: Record<Action, { label: string; field: "reason" | "payoutReference"; fieldLabel: string; required: boolean; done: string }> = {
  approve: { label: "Approve", field: "reason", fieldLabel: "Note (optional)", required: false, done: "Withdrawal approved. It is now awaiting payout." },
  reject: { label: "Reject", field: "reason", fieldLabel: "Reason (optional)", required: false, done: "Withdrawal rejected and funds released." },
  complete: { label: "Mark as paid", field: "payoutReference", fieldLabel: "Bank / provider payout reference", required: true, done: "Payout completed." },
  fail: { label: "Mark as failed", field: "reason", fieldLabel: "Why did the payout fail?", required: true, done: "Payout failed. Funds returned to the customer." },
};

const errorText = (error: unknown) => normalizeApiError(error).message;
const dateText = (value?: string | null) => (value ? new Date(value).toLocaleString() : "—");

export function AdminWithdrawalsPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const readOnly = String(user?.role).toUpperCase() === "AUDITOR";
  const [queue, setQueue] = useState<Queue>("PENDING");
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState<{ row: Withdrawal; action: Action } | null>(null);
  const [text, setText] = useState("");

  const list = useQuery({
    queryKey: ["admin", "withdrawals", queue, page],
    queryFn: async () =>
      unwrapApiData<WithdrawalList>(await api.get("/admin/withdrawals", { params: { status: queue, page, limit: 20 } })),
  });

  const close = () => { setTarget(null); setText(""); };

  const decide = useMutation({
    mutationFn: async ({ row, action }: { row: Withdrawal; action: Action }) => {
      const value = text.trim();
      await api.post(`/admin/withdrawals/${row.id}/${action}`, value ? { [ACTIONS[action].field]: value } : {});
    },
    onSuccess: (_data, { action }) => { toast.success(ACTIONS[action].done); close(); },
    onError: (error) => toast.error(errorText(error)),
    // Refresh even after an error: the withdrawal may have expired or been handled by someone else.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["admin"] }),
  });

  const open = (row: Withdrawal, action: Action) => { setTarget({ row, action }); setText(""); };
  const rows = list.data?.withdrawals ?? [];
  const totalPages = list.data?.pagination.totalPages ?? 0;
  const config = target ? ACTIONS[target.action] : null;

  return (
    <section className="portal-content p7-content">
      <div className="p7-heading">
        <div>
          <p className="eyebrow">ADMINISTRATION</p>
          <h1>Withdrawals</h1>
          <p className="muted">{readOnly ? "Withdrawals waiting for approval or payout (view only)." : "Approve requests first, then record whether the payout succeeded. Funds stay locked until then."}</p>
        </div>
      </div>

      <article className="portal-card p7-panel">
        <div className="p7-panel-head">
          <div>
            <h2>{queue === "PENDING" ? "Waiting for approval" : "Waiting for payout"}</h2>
            <p>{list.data ? `Records: ${list.data.pagination.total}` : ""}</p>
          </div>
          <div>
            {(["PENDING", "PROCESSING"] as const).map((value) => (
              <button
                key={value}
                type="button"
                className={`btn btn-sm ${queue === value ? "btn-primary" : "btn-secondary"}`}
                aria-pressed={queue === value}
                onClick={() => { setQueue(value); setPage(1); close(); }}
              >
                {value === "PENDING" ? "Approval" : "Payout"}
              </button>
            ))}
          </div>
        </div>

        {list.isLoading ? (
          <p className="muted" role="status">Loading withdrawals…</p>
        ) : list.isError ? (
          <p role="alert">{errorText(list.error)} <button className="btn btn-secondary btn-sm" onClick={() => void list.refetch()}>Retry</button></p>
        ) : rows.length === 0 ? (
          <p className="muted">No withdrawals in this queue.</p>
        ) : (
          <div className="p7-table-wrap">
            <table className="p7-table">
              <thead>
                <tr><th>Reference</th><th>Customer</th><th>Account</th><th>Amount</th><th>Requested</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.reference}</td>
                    <td>{row.sourceAccount?.user?.name ?? "—"}<br /><small>{row.sourceAccount?.user?.email}</small></td>
                    <td>{row.sourceAccount?.accountNumber ?? "—"}</td>
                    <td>{row.amount} {row.currencyCode}</td>
                    <td>{dateText(row.createdAt)}{queue === "PENDING" && row.expiresAt && <><br /><small>Expires {dateText(row.expiresAt)}</small></>}</td>
                    <td>
                      {readOnly ? (
                        <small>View only</small>
                      ) : queue === "PENDING" && row.canDecide === false ? (
                        <small>Super Admin only (large amount)</small>
                      ) : queue === "PENDING" ? (
                        <>
                          <button className="btn btn-primary btn-sm" onClick={() => open(row, "approve")}>Approve</button>{" "}
                          <button className="btn btn-secondary btn-sm" onClick={() => open(row, "reject")}>Reject</button>
                        </>
                      ) : row.metadata?.payoutStatus === "AWAITING_PAYOUT" ? (
                        <>
                          <button className="btn btn-primary btn-sm" onClick={() => open(row, "complete")}>Mark as paid</button>{" "}
                          <button className="btn btn-secondary btn-sm" onClick={() => open(row, "fail")}>Mark as failed</button>
                        </>
                      ) : (
                        <small>Needs manual review</small>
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

      {target && config && (
        <article className="portal-card p7-panel">
          <div className="p7-panel-head">
            <div>
              <h2>{config.label}: {target.row.reference}</h2>
              <p>{target.row.amount} {target.row.currencyCode} · {target.row.sourceAccount?.user?.name}</p>
            </div>
          </div>
          <form
            className="p7-form-grid one-col"
            onSubmit={(event) => { event.preventDefault(); decide.mutate(target); }}
          >
            <label>{config.fieldLabel}
              <input
                autoFocus
                value={text}
                onChange={(event) => setText(event.target.value)}
                required={config.required}
                minLength={3}
                maxLength={config.field === "payoutReference" ? 200 : 500}
              />
            </label>
            <button className="btn btn-primary" disabled={decide.isPending || (config.required && text.trim().length < 3)}>
              {decide.isPending ? "Saving…" : `Confirm: ${config.label}`}
            </button>
            <button type="button" className="btn btn-secondary" disabled={decide.isPending} onClick={close}>Cancel</button>
          </form>
        </article>
      )}
    </section>
  );
}
