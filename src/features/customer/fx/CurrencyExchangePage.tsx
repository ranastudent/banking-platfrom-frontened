import { humanize } from "../../../lib/utils/labels";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "../../../lib/api/apiClient";
import { unwrapApiData } from "../../../lib/api/apiTypes";
import { useCodeDestination } from "../../demo/useDemo";
import { normalizeApiError } from "../../../lib/api/apiError";

type Account = { id: string; accountNumber: string; status: string; balances?: { currencyCode: string; availableBalance: string }[] };
type Pair = { sourceCurrency: string; targetCurrency: string; rate: string };
type Policy = { maxWithoutApprovalBdt: string; dailyWithoutApprovalBdt: string; approvalValidHours: number };
type Quote = { rate: string; targetAmount: string; needsApproval: boolean; approvalReason: string | null };
type FxRequest = {
  id: string; accountId: string; sourceCurrency: string | null; requestedCurrency: string; requestedAmount: string;
  purposeCategory: string; status: string; reviewNotes: string | null; expiresAt: string | null; createdAt: string;
  account?: { accountNumber: string };
};

const PURPOSES = ["TRAVEL", "EDUCATION", "MEDICAL", "BUSINESS", "FAMILY_SUPPORT", "OTHER"];
const errorText = (error: unknown) => normalizeApiError(error).message;
// "FAMILY_SUPPORT" → "Family support"
const words = (value: string) => humanize(value);
const money = (value: string | number) => Number(value).toLocaleString(undefined, { maximumFractionDigits: 8 });
const positive = (value: string) => /^\d+(\.\d{1,8})?$/.test(value) && Number(value) > 0;

/** The smallest source amount that buys the approved amount, never more than it. */
const sourceFor = (target: string, rate: string, decimals = 2) => {
  const factor = 10 ** decimals;
  return String(Math.floor((Number(target) / Number(rate)) * factor + 1e-6) / factor);
};

export function CurrencyExchangePage() {
  const queryClient = useQueryClient();
  const codeDestination = useCodeDestination();
  const accounts = useQuery({
    queryKey: ["customer", "accounts"],
    queryFn: async () => unwrapApiData<{ accounts: Account[] }>(await api.get("/accounts")).accounts,
  });
  const pairs = useQuery({
    queryKey: ["customer", "fx-pairs"],
    queryFn: async () => unwrapApiData<{ pairs: Pair[]; policy: Policy }>(await api.get("/fx/pairs")),
  });
  const requests = useQuery({
    queryKey: ["customer", "fx-requests"],
    refetchOnMount: "always",
    // Only poll while an admin decision is awaited; the backend limits requests per client.
    refetchInterval: (query) => (query.state.data?.some((r) => r.status === "PENDING") ? 60_000 : false),
    queryFn: async () => unwrapApiData<{ requests: FxRequest[] }>(await api.get("/fx-requests")).requests,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["customer"] });
  const activeAccounts = (accounts.data ?? []).filter((a) => a.status === "ACTIVE");

  // ---- exchange
  const [accountId, setAccountId] = useState("");
  const [pairKey, setPairKey] = useState("");
  const [amount, setAmount] = useState("");
  const [fxRequestId, setFxRequestId] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [key, setKey] = useState(() => crypto.randomUUID());
  const sending = useRef(false);
  // Any change to what is being exchanged needs a new code and a new key.
  const restart = () => { setOtp(""); setOtpSent(false); setKey(crypto.randomUUID()); };

  const account = activeAccounts.find((a) => a.id === accountId) ?? activeAccounts[0];
  const pair = (pairs.data?.pairs ?? []).find((p) => `${p.sourceCurrency}/${p.targetCurrency}` === pairKey) ?? pairs.data?.pairs[0];
  const available = account?.balances?.find((b) => b.currencyCode === pair?.sourceCurrency)?.availableBalance ?? "0";
  const usable = (requests.data ?? []).filter(
    (r) => r.status === "APPROVED" && r.accountId === account?.id && r.sourceCurrency === pair?.sourceCurrency && r.requestedCurrency === pair?.targetCurrency,
  );
  const approval = usable.find((r) => r.id === fxRequestId);
  // Ask for a price once typing pauses, not on every keystroke.
  const [settled, setSettled] = useState("");
  useEffect(() => { const timer = setTimeout(() => setSettled(amount), 600); return () => clearTimeout(timer); }, [amount]);
  const quoteQuery = useQuery({
    queryKey: ["customer", "fx-quote", pair?.sourceCurrency, pair?.targetCurrency, settled],
    enabled: !!pair && positive(settled),
    retry: false,
    queryFn: async () =>
      unwrapApiData<Quote>(await api.get("/fx/quote", { params: { sourceCurrency: pair!.sourceCurrency, targetCurrency: pair!.targetCurrency, sourceAmount: settled } })),
  });
  // A price for an older amount must never enable the buttons.
  const current = settled === amount;
  const quote = { data: current ? quoteQuery.data : undefined, isError: current && quoteQuery.isError, error: quoteQuery.error };
  const exchangeBody = () => ({
    accountId: account!.id, sourceCurrency: pair!.sourceCurrency, targetCurrency: pair!.targetCurrency, sourceAmount: amount,
    ...(approval ? { fxRequestId: approval.id } : {}),
  });
  const overApproval = !!approval && !!quote.data && Number(quote.data.targetAmount) > Number(approval.requestedAmount);
  const blocked = !quote.data || (quote.data.needsApproval && !approval) || overApproval;

  const sendOtp = useMutation({
    mutationFn: async () => api.post("/fx/exchange/otp/request", exchangeBody()),
    onSuccess: (response) => { setOtpSent(true); toast.success((response.data as { data?: { message?: string } })?.data?.message ?? `Code sent to ${codeDestination}.`); },
    onError: (error) => toast.error(errorText(error)),
  });
  const exchange = useMutation({
    mutationFn: async () => api.post("/fx/exchange", { ...exchangeBody(), otp }, { headers: { "Idempotency-Key": key } }),
    onSettled: () => { sending.current = false; },
    onSuccess: async () => {
      toast.success("Currency exchanged.");
      setAmount(""); setFxRequestId(""); restart();
      await refresh();
    },
    onError: (error) => toast.error(errorText(error)),
  });

  const useApproval = (request: FxRequest) => {
    const match = pairs.data?.pairs.find((p) => p.sourceCurrency === request.sourceCurrency && p.targetCurrency === request.requestedCurrency);
    if (!match) { toast.error("There is no active rate for this currency pair right now."); return; }
    setAccountId(request.accountId);
    setPairKey(`${match.sourceCurrency}/${match.targetCurrency}`);
    setFxRequestId(request.id);
    setAmount(sourceFor(request.requestedAmount, match.rate));
    restart();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // ---- apply for approval
  const empty = { requestedAmount: "", purposeCategory: "", purposeDescription: "", supportingReference: "" };
  const [form, setForm] = useState(empty);
  const [applyKey, setApplyKey] = useState(() => crypto.randomUUID());
  const applying = useRef(false);
  const set = (name: keyof typeof empty, value: string) => { setForm((f) => ({ ...f, [name]: value })); setApplyKey(crypto.randomUUID()); };
  const apply = useMutation({
    mutationFn: async () =>
      api.post(
        "/fx-requests",
        {
          accountId: account!.id, sourceCurrency: pair!.sourceCurrency, requestedCurrency: pair!.targetCurrency,
          ...form, supportingReference: form.supportingReference || undefined,
        },
        { headers: { "Idempotency-Key": applyKey } },
      ),
    onSettled: () => { applying.current = false; },
    onSuccess: async () => {
      toast.success("Request sent for approval.");
      setForm(empty); setApplyKey(crypto.randomUUID());
      await refresh();
    },
    onError: (error) => toast.error(errorText(error)),
  });

  // ---- my requests
  const [answering, setAnswering] = useState("");
  const [answer, setAnswer] = useState("");
  const act = useMutation({
    mutationFn: async (p: { id: string; action: "cancel" | "respond" }) =>
      api.post(`/fx-requests/${p.id}/${p.action}`, p.action === "respond" ? { response: answer } : {}),
    onSuccess: () => { setAnswering(""); setAnswer(""); toast.success("Request updated."); },
    onError: (error) => toast.error(errorText(error)),
    onSettled: refresh,
  });

  if (accounts.isLoading || pairs.isLoading) return <section className="portal-content"><p className="muted" role="status">Loading…</p></section>;
  if (accounts.isError || pairs.isError) return <section className="portal-content"><p role="alert">{errorText(accounts.error ?? pairs.error)}</p></section>;
  const policy = pairs.data!.policy;
  const ready = !!account && !!pair;

  return (
    <section className="portal-content p7-content">
      <div className="p7-heading">
        <div>
          <p className="eyebrow">CUSTOMER WORKSPACE</p>
          <h1>Currency Exchange</h1>
          <p className="muted">
            Without approval: up to {money(policy.maxWithoutApprovalBdt)} BDT per exchange and {money(policy.dailyWithoutApprovalBdt)} BDT per day. Apply below for more.
          </p>
        </div>
      </div>

      {!ready && <article className="portal-card p7-panel"><p className="muted">You need an active account and an active exchange rate to exchange currency.</p></article>}

      {ready && (
        <article className="portal-card p7-panel">
          <div className="p7-panel-head"><div><h2>Exchange</h2><p>Balance: {money(available)} {pair.sourceCurrency}</p></div></div>
          <form className="p7-form-grid" aria-label="Exchange currency" onSubmit={(e) => { e.preventDefault(); if (sending.current) return; sending.current = true; exchange.mutate(); }}>
            <label>Account
              <select value={account.id} onChange={(e) => { setAccountId(e.target.value); setFxRequestId(""); restart(); }}>
                {activeAccounts.map((a) => <option key={a.id} value={a.id}>{a.accountNumber}</option>)}
              </select>
            </label>
            <label>Currencies
              <select value={`${pair.sourceCurrency}/${pair.targetCurrency}`} onChange={(e) => { setPairKey(e.target.value); setFxRequestId(""); restart(); }}>
                {pairs.data!.pairs.map((p) => <option key={`${p.sourceCurrency}/${p.targetCurrency}`} value={`${p.sourceCurrency}/${p.targetCurrency}`}>{p.sourceCurrency} → {p.targetCurrency}</option>)}
              </select>
            </label>
            <label>Amount you pay ({pair.sourceCurrency})
              <input inputMode="decimal" value={amount} required onChange={(e) => { setAmount(e.target.value.trim()); restart(); }} />
            </label>
            <label>Approval to use
              <select value={approval?.id ?? ""} onChange={(e) => { setFxRequestId(e.target.value); restart(); }}>
                <option value="">None</option>
                {usable.map((r) => <option key={r.id} value={r.id}>Up to {money(r.requestedAmount)} {r.requestedCurrency}</option>)}
              </select>
            </label>
            {otpSent && (
              <label>OTP
                <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} />
              </label>
            )}
            <div className="button-row">
              <button type="button" className="btn btn-secondary" disabled={blocked || sendOtp.isPending} onClick={() => sendOtp.mutate()}>{otpSent ? "Resend OTP" : "Send OTP"}</button>
              <button className="btn btn-primary" disabled={blocked || !/^\d{6}$/.test(otp) || exchange.isPending}>{exchange.isPending ? "Exchanging…" : "Exchange"}</button>
            </div>
          </form>
          {quote.isError && <p role="alert">{errorText(quote.error)}</p>}
          {quote.data && <p>You get about <strong>{money(quote.data.targetAmount)} {pair.targetCurrency}</strong> at {money(quote.data.rate)}.</p>}
          {quote.data?.needsApproval && !approval && <p role="alert">{quote.data.approvalReason}. Apply for approval below.</p>}
          {overApproval && <p role="alert">This is more than the approval covers.</p>}
        </article>
      )}

      {ready && (
        <article className="portal-card p7-panel">
          <div className="p7-panel-head"><div><h2>Apply for approval</h2><p>For {pair.sourceCurrency} → {pair.targetCurrency} from account {account.accountNumber}. An approval is valid for {policy.approvalValidHours} hours and can be used once.</p></div></div>
          <form className="p7-form-grid" aria-label="Apply for FX approval" onSubmit={(e) => { e.preventDefault(); if (applying.current) return; applying.current = true; apply.mutate(); }}>
            <label>Amount you need ({pair.targetCurrency})
              <input inputMode="decimal" value={form.requestedAmount} required onChange={(e) => set("requestedAmount", e.target.value.trim())} />
            </label>
            <label>Purpose
              <select value={form.purposeCategory} required onChange={(e) => set("purposeCategory", e.target.value)}>
                <option value="">Choose a purpose</option>
                {PURPOSES.map((p) => <option key={p} value={p}>{words(p)}</option>)}
              </select>
            </label>
            <label>Details
              <textarea value={form.purposeDescription} required minLength={10} maxLength={1000} onChange={(e) => set("purposeDescription", e.target.value)} />
            </label>
            <label>Document reference (optional)
              <input value={form.supportingReference} maxLength={200} placeholder="Passport, invoice or admission number" onChange={(e) => set("supportingReference", e.target.value)} />
            </label>
            <button className="btn btn-primary" disabled={apply.isPending}>{apply.isPending ? "Sending…" : "Send for approval"}</button>
          </form>
        </article>
      )}

      <article className="portal-card p7-panel">
        <div className="p7-panel-head"><div><h2>My requests</h2></div></div>
        {requests.isError ? <p role="alert">{errorText(requests.error)}</p> : (requests.data ?? []).length === 0 ? (
          <p className="muted">You have not applied for any approval yet.</p>
        ) : (
          <div className="p7-table-wrap">
            <table className="p7-table" aria-label="My FX requests">
              <thead><tr><th>Amount</th><th>Purpose</th><th>Status</th><th>Reviewer’s note</th><th>Requested</th><th>Actions</th></tr></thead>
              <tbody>
                {requests.data?.map((r) => (
                  <tr key={r.id}>
                    <td>{money(r.requestedAmount)} {r.requestedCurrency}<br /><small>paid in {r.sourceCurrency ?? "—"}</small></td>
                    <td>{words(r.purposeCategory)}</td>
                    <td><span className={`p6-status status-${r.status.toLowerCase()}`}>{words(r.status)}</span>
                      {r.status === "APPROVED" && r.expiresAt && <><br /><small>until {new Date(r.expiresAt).toLocaleString()}</small></>}</td>
                    <td>{r.reviewNotes ?? "—"}</td>
                    <td>{new Date(r.createdAt).toLocaleString()}</td>
                    <td>
                      {r.status === "APPROVED" && <><button className="btn btn-primary btn-sm" onClick={() => useApproval(r)}>Use</button>{" "}</>}
                      {r.status === "NEEDS_MORE_INFORMATION" && answering !== r.id && <><button className="btn btn-primary btn-sm" onClick={() => { setAnswering(r.id); setAnswer(""); }}>Answer</button>{" "}</>}
                      {["PENDING", "APPROVED", "NEEDS_MORE_INFORMATION"].includes(r.status) && (
                        <button className="btn btn-secondary btn-sm" disabled={act.isPending} onClick={() => act.mutate({ id: r.id, action: "cancel" })}>Cancel</button>
                      )}
                      {answering === r.id && (
                        <form className="p7-form-grid" onSubmit={(e) => { e.preventDefault(); act.mutate({ id: r.id, action: "respond" }); }}>
                          <label>Your answer<textarea value={answer} required minLength={3} maxLength={1000} onChange={(e) => setAnswer(e.target.value)} /></label>
                          <button className="btn btn-primary btn-sm" disabled={act.isPending}>Send answer</button>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </article>
    </section>
  );
}
