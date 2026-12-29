import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "../../../lib/api/apiClient";
import { unwrapApiData } from "../../../lib/api/apiTypes";
import { normalizeApiError } from "../../../lib/api/apiError";
import { ConfirmDecision, type PendingDecision } from "../../../components/shared/ConfirmDecision";

type Reserve = { id: string; currencyCode: string; availableReserve: string; lockedReserve: string; updatedAt: string };
type Adjustment = {
  id: string;
  currencyCode: string;
  amount: string;
  direction: "INCREASE" | "DECREASE";
  reason: string;
  requestedById: string; canApprove: boolean; canReject: boolean;
  requestedBy?: { name?: string; email?: string } | null;
  createdAt: string;
};

const errorText = (error: unknown) => normalizeApiError(error).message;
const dateText = (value?: string | null) => (value ? new Date(value).toLocaleString() : "—");

export function AdminReservesPage() {
  const queryClient = useQueryClient();
  const [currency, setCurrency] = useState("BDT");
  const [confirming, setConfirming] = useState<PendingDecision | null>(null);
  const [amount, setAmount] = useState("");
  const [direction, setDirection] = useState("INCREASE");
  const [reason, setReason] = useState("");
  // One key per distinct request: a double click or network retry cannot create two.
  const [key, setKey] = useState(() => crypto.randomUUID());
  const edit = (setter: (value: string) => void) => (value: string) => { setter(value); setKey(crypto.randomUUID()); };

  const reserves = useQuery({
    queryKey: ["admin", "reserves"],
    queryFn: async () =>
      unwrapApiData<{ reserves: Reserve[] }>(await api.get("/admin/currency-reserves", { params: { page: 1, limit: 100 } })),
  });
  const pending = useQuery({
    queryKey: ["admin", "reserve-adjustments"],
    // Another admin may submit while this page is open.
    refetchOnMount: "always",
    refetchInterval: 60_000,
    queryFn: async () =>
      unwrapApiData<{ requests: Adjustment[] }>(
        await api.get("/admin/currency-reserves/adjustments", { params: { status: "PENDING", limit: 100 } }),
      ),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin"] });

  // Blocks the second click of a double click before React re-renders the button.
  const sending = useRef(false);
  const submit = useMutation({
    onSettled: () => { sending.current = false; },
    mutationFn: async () => {
      await api.post(`/admin/currency-reserves/${currency}/adjust`, { amount, direction, reason }, { headers: { "Idempotency-Key": key } });
    },
    onSuccess: async () => {
      toast.success("Request submitted for approval.");
      setAmount("");
      setReason("");
      setKey(crypto.randomUUID());
      await refresh();
    },
    onError: (error) => toast.error(errorText(error)),
  });

  const decide = useMutation({
    mutationFn: async ({ id, decision }: { id: string; decision: "APPROVED" | "REJECTED" }) => {
      await api.post(`/admin/currency-reserves/adjustments/${id}/decision`, { decision });
    },
    onSuccess: (_data, { decision }) => toast.success(decision === "APPROVED" ? "Reserve updated." : "Request closed without changes."),
    onError: (error) => toast.error(errorText(error)),
    onSettled: async () => { setConfirming(null); await refresh(); },
  });

  return (
    <section className="portal-content p7-content">
      <div className="p7-heading">
        <div>
          <p className="eyebrow">ADMINISTRATION</p>
          <h1>Currency Reserves</h1>
          <p className="muted">A super admin approves other admins’ requests; any other admin approves a super admin’s.</p>
        </div>
      </div>

      <div className="p7-two-col">
        <article className="portal-card p7-panel">
          <div className="p7-panel-head"><div><h2>Reserve balances</h2></div></div>
          {reserves.isLoading ? (
            <p className="muted" role="status">Loading reserves…</p>
          ) : reserves.isError ? (
            <p role="alert">{errorText(reserves.error)}</p>
          ) : (
            <div className="p7-table-wrap">
              <table className="p7-table">
                <thead><tr><th>Currency</th><th>Available</th><th>Locked</th><th>Updated</th></tr></thead>
                <tbody>
                  {(reserves.data?.reserves ?? []).map((row) => (
                    <tr key={row.id}>
                      <td>{row.currencyCode}</td>
                      <td>{Number(row.availableReserve).toLocaleString()}</td>
                      <td>{Number(row.lockedReserve).toLocaleString()}</td>
                      <td>{dateText(row.updatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>

        <article className="portal-card p7-panel">
          <div className="p7-panel-head"><div><h2>Request an adjustment</h2><p>The balance changes only after approval.</p></div></div>
          <form className="p7-form-grid one-col" onSubmit={(event) => { event.preventDefault(); if (sending.current) return; sending.current = true; submit.mutate(); }}>
            <label>Currency<select value={currency} required onChange={(e) => edit(setCurrency)(e.target.value)}>{(reserves.data?.reserves.length ? reserves.data.reserves.map((r) => r.currencyCode) : [currency]).map((code) => <option key={code} value={code}>{code}</option>)}</select></label>
            <label>Amount<input type="number" min="0.00000001" step="any" value={amount} required onChange={(e) => edit(setAmount)(e.target.value)} /></label>
            <label>Direction<select value={direction} onChange={(e) => edit(setDirection)(e.target.value)}><option>INCREASE</option><option>DECREASE</option></select></label>
            <label>Reason<textarea value={reason} required minLength={3} maxLength={500} onChange={(e) => edit(setReason)(e.target.value)} /></label>
            <button className="btn btn-primary" disabled={submit.isPending}>{submit.isPending ? "Submitting…" : "Submit for approval"}</button>
          </form>
        </article>
      </div>

      <article className="portal-card p7-panel">
        <div className="p7-panel-head"><div><h2>Pending approvals</h2></div></div>
        {pending.isLoading ? (
          <p className="muted" role="status">Loading requests…</p>
        ) : pending.isError ? (
          <p role="alert">{errorText(pending.error)}</p>
        ) : (pending.data?.requests ?? []).length === 0 ? (
          <p className="muted">Nothing is waiting for approval.</p>
        ) : (
          <div className="p7-table-wrap">
            <table className="p7-table">
              <thead><tr><th>Change</th><th>Reason</th><th>Requested by</th><th>Requested</th><th>Actions</th></tr></thead>
              <tbody>
                {pending.data?.requests.map((row) => {
                  return (
                    <tr key={row.id}>
                      <td>{row.direction} {Number(row.amount).toLocaleString()} {row.currencyCode}</td>
                      <td>{row.reason}</td>
                      <td>{row.requestedBy?.name}<br /><small>{row.requestedBy?.email}</small></td>
                      <td>{dateText(row.createdAt)}</td>
                      <td>
                        {row.canApprove && (
                          <><button className="btn btn-primary btn-sm" disabled={decide.isPending} onClick={() => setConfirming({ id: row.id, decision: "APPROVED", summary: `${row.direction} ${Number(row.amount).toLocaleString()} ${row.currencyCode}` })}>Approve</button>{" "}
                            <button className="btn btn-secondary btn-sm" disabled={decide.isPending} onClick={() => setConfirming({ id: row.id, decision: "REJECTED", summary: `${row.direction} ${Number(row.amount).toLocaleString()} ${row.currencyCode}` })}>Reject</button></>
                        )}
                        {!row.canApprove && (
                          <><small>{row.canReject ? "Waiting for another admin" : "Waiting for a super admin"}</small>{" "}
                            {row.canReject && <button className="btn btn-secondary btn-sm" disabled={decide.isPending} onClick={() => setConfirming({ id: row.id, decision: "REJECTED", summary: `${row.direction} ${Number(row.amount).toLocaleString()} ${row.currencyCode}`, cancel: true })}>Cancel</button>}</>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </article>
      <ConfirmDecision pending={confirming} busy={decide.isPending} close={() => setConfirming(null)}
        onConfirm={(item) => decide.mutate({ id: item.id, decision: item.decision })} />
    </section>
  );
}
