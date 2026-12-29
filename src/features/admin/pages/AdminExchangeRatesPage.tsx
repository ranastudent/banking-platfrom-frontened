import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "../../../lib/api/apiClient";
import { unwrapApiData } from "../../../lib/api/apiTypes";
import { normalizeApiError } from "../../../lib/api/apiError";
import { ConfirmDecision, type PendingDecision } from "../../../components/shared/ConfirmDecision";

type Rate = {
  id: string; baseCurrency: string; quoteCurrency: string; rate: string; buyRate?: string | null; sellRate?: string | null;
  version: number; status: string; effectiveFrom: string; effectiveTo?: string | null;
};
type Change = {
  id: string; baseCurrency: string; quoteCurrency: string; rate: string; buyRate?: string | null; sellRate?: string | null;
  effectiveFrom?: string | null; requestedById: string; canApprove: boolean; canReject: boolean; requestedBy?: { name?: string; email?: string } | null; createdAt: string;
};

const errorText = (error: unknown) => normalizeApiError(error).message;
const dateText = (value?: string | null) => (value ? new Date(value).toLocaleString() : "—");
const numberText = (value?: string | null) => (value ? Number(value).toLocaleString(undefined, { maximumFractionDigits: 10 }) : "—");
const emptyForm = { baseCurrency: "USD", quoteCurrency: "BDT", rate: "", buyRate: "", sellRate: "", effectiveFrom: "" };

export function AdminExchangeRatesPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyForm);
  const [confirming, setConfirming] = useState<PendingDecision | null>(null);
  // One key per distinct request: a double click or network retry cannot create two.
  const [key, setKey] = useState(() => crypto.randomUUID());
  const set = (name: keyof typeof emptyForm, value: string) => {
    setForm((current) => ({ ...current, [name]: value }));
    setKey(crypto.randomUUID());
  };

  const rates = useQuery({
    queryKey: ["admin", "exchange-rates"],
    queryFn: async () =>
      unwrapApiData<{ exchangeRates: Rate[] }>(await api.get("/admin/exchange-rates", { params: { page: 1, limit: 100 } })),
  });
  const pending = useQuery({
    queryKey: ["admin", "exchange-rate-changes"],
    // Another admin may submit while this page is open.
    refetchOnMount: "always",
    refetchInterval: 60_000,
    queryFn: async () =>
      unwrapApiData<{ requests: Change[] }>(
        await api.get("/admin/exchange-rates/changes", { params: { status: "PENDING", limit: 100 } }),
      ),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin"] });

  // Blocks the second click of a double click before React re-renders the button.
  const sending = useRef(false);
  const submit = useMutation({
    onSettled: () => { sending.current = false; },
    mutationFn: async () => {
      await api.post(
        "/admin/exchange-rates",
        {
          baseCurrency: form.baseCurrency,
          quoteCurrency: form.quoteCurrency,
          rate: Number(form.rate),
          buyRate: form.buyRate ? Number(form.buyRate) : undefined,
          sellRate: form.sellRate ? Number(form.sellRate) : undefined,
          effectiveFrom: form.effectiveFrom ? new Date(form.effectiveFrom).toISOString() : undefined,
          source: "ADMIN",
        },
        { headers: { "Idempotency-Key": key } },
      );
    },
    onSuccess: async () => {
      toast.success("Rate submitted for approval.");
      setForm(emptyForm);
      setKey(crypto.randomUUID());
      await refresh();
    },
    onError: (error) => toast.error(errorText(error)),
  });

  const decide = useMutation({
    mutationFn: async ({ id, decision }: { id: string; decision: "APPROVED" | "REJECTED" }) => {
      await api.post(`/admin/exchange-rates/changes/${id}/decision`, { decision });
    },
    onSuccess: (_data, { decision }) => toast.success(decision === "APPROVED" ? "Rate is now approved." : "Request closed without changes."),
    onError: (error) => toast.error(errorText(error)),
    onSettled: async () => { setConfirming(null); await refresh(); },
  });

  return (
    <section className="portal-content p7-content">
      <div className="p7-heading">
        <div>
          <p className="eyebrow">ADMINISTRATION</p>
          <h1>Exchange Rate Management</h1>
          <p className="muted">A super admin approves other admins’ requests; any other admin approves a super admin’s. Versions are numbered automatically.</p>
        </div>
      </div>

      <article className="portal-card p7-panel">
        <div className="p7-panel-head"><div><h2>Propose a new rate</h2><p>Nothing changes until it is approved.</p></div></div>
        <form className="p7-form-grid" onSubmit={(event) => { event.preventDefault(); if (sending.current) return; sending.current = true; submit.mutate(); }}>
          <label>From currency<input value={form.baseCurrency} maxLength={3} required onChange={(e) => set("baseCurrency", e.target.value.toUpperCase())} /></label>
          <label>To currency<input value={form.quoteCurrency} maxLength={3} required onChange={(e) => set("quoteCurrency", e.target.value.toUpperCase())} /></label>
          <label>Rate<input type="number" min="0.0000000001" step="any" value={form.rate} required onChange={(e) => set("rate", e.target.value)} /></label>
          <label>Buy rate (optional)<input type="number" min="0.0000000001" step="any" value={form.buyRate} onChange={(e) => set("buyRate", e.target.value)} /></label>
          <label>Sell rate (optional)<input type="number" min="0.0000000001" step="any" value={form.sellRate} onChange={(e) => set("sellRate", e.target.value)} /></label>
          <label>Starts at (empty = when approved)<input type="datetime-local" value={form.effectiveFrom} onChange={(e) => set("effectiveFrom", e.target.value)} /></label>
          <button className="btn btn-primary" disabled={submit.isPending}>{submit.isPending ? "Submitting…" : "Submit for approval"}</button>
        </form>
      </article>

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
            <table className="p7-table" aria-label="Pending rate changes">
              <thead><tr><th>Pair</th><th>Rate</th><th>Buy / Sell</th><th>Starts</th><th>Requested by</th><th>Actions</th></tr></thead>
              <tbody>
                {pending.data?.requests.map((row) => {
                  return (
                    <tr key={row.id}>
                      <td>{row.baseCurrency}/{row.quoteCurrency}</td>
                      <td>{numberText(row.rate)}</td>
                      <td>{numberText(row.buyRate)} / {numberText(row.sellRate)}</td>
                      <td>{row.effectiveFrom ? dateText(row.effectiveFrom) : "When approved"}</td>
                      <td>{row.requestedBy?.name}<br /><small>{row.requestedBy?.email}</small></td>
                      <td>
                        {row.canApprove && (
                          <><button className="btn btn-primary btn-sm" disabled={decide.isPending} onClick={() => setConfirming({ id: row.id, decision: "APPROVED", summary: `${row.baseCurrency}/${row.quoteCurrency} ${numberText(row.rate)}` })}>Approve</button>{" "}
                            <button className="btn btn-secondary btn-sm" disabled={decide.isPending} onClick={() => setConfirming({ id: row.id, decision: "REJECTED", summary: `${row.baseCurrency}/${row.quoteCurrency} ${numberText(row.rate)}` })}>Reject</button></>
                        )}
                        {!row.canApprove && (
                          <><small>{row.canReject ? "Waiting for another admin" : "Waiting for a super admin"}</small>{" "}
                            {row.canReject && <button className="btn btn-secondary btn-sm" disabled={decide.isPending} onClick={() => setConfirming({ id: row.id, decision: "REJECTED", summary: `${row.baseCurrency}/${row.quoteCurrency} ${numberText(row.rate)}`, cancel: true })}>Cancel</button>}</>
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

      <article className="portal-card p7-panel">
        <div className="p7-panel-head"><div><h2>Rates</h2></div></div>
        {rates.isLoading ? (
          <p className="muted" role="status">Loading rates…</p>
        ) : rates.isError ? (
          <p role="alert">{errorText(rates.error)}</p>
        ) : (
          <div className="p7-table-wrap">
            <table className="p7-table" aria-label="Exchange rates">
              <thead><tr><th>Pair</th><th>Rate</th><th>Version</th><th>Status</th><th>From</th><th>Until</th></tr></thead>
              <tbody>
                {(rates.data?.exchangeRates ?? []).map((row) => (
                  <tr key={row.id}>
                    <td>{row.baseCurrency}/{row.quoteCurrency}</td>
                    <td>{numberText(row.rate)}</td>
                    <td>{row.version}</td>
                    <td>{row.status}</td>
                    <td>{dateText(row.effectiveFrom)}</td>
                    <td>{dateText(row.effectiveTo)}</td>
                  </tr>
                ))}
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
