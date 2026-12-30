import { useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "../../lib/api/apiClient";
import { useAuth } from "../../app/providers/AuthProvider";
import { isSourceCode, sourceName } from "../../lib/utils/labels";

export type Row = Record<string, any>;

export const unwrap = (r: any) => r?.data?.data ?? r?.data;
export const errorText = (e: any) =>
  e?.response?.data?.error?.message ?? e?.response?.data?.message ?? e?.message ?? "Request failed.";
export const when = (v?: string) => (v ? new Date(v).toLocaleString() : "—");
export const label = (v?: string) => (isSourceCode(v) ? sourceName(v) : String(v ?? "—").replaceAll("_", " "));
export const money = (value: unknown, currency = "BDT") =>
  value == null ? "—" : `${Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${currency}`;

export function useStaffRole() {
  const { user } = useAuth();
  const role = String(user?.role ?? "").toUpperCase();
  return { role, base: role === "RISK_ANALYST" ? "/analyst" : `/${role.toLowerCase()}`, canInvestigate: role === "RISK_ANALYST" };
}

/** A write that reports the server's message and refreshes the investigation screens. */
export function useWrite(done?: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ url, body, method = "post" }: { url: string; body?: Row; method?: "post" | "patch"; message: string }) =>
      api[method](url, body ?? {}),
    onSuccess: (result: any, variables) => {
      // A released transfer over the daily limit still needs the transfer approval step.
      if (unwrap(result)?.transaction?.status === "PENDING") {
        toast.info("Released from risk review. It is over the daily limit, so it now waits in Transfer Approvals.", { duration: 9000 });
      } else toast.success(variables.message);
      done?.();
    },
    onError: (e) => toast.error(errorText(e)),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["risk"] });
      void queryClient.invalidateQueries({ queryKey: ["analyst"] });
    },
  });
}

const BAD = /REJECTED|CRITICAL|HIGH|FROZEN|ESCALATED|FREEZE$/;
const GOOD = /APPROVED|RESOLVED|FALSE_POSITIVE|ACTIVE|CLOSED|LOW/;
export const Badge = ({ value }: { value?: string }) => {
  const text = String(value ?? "—");
  return <span className={`status-badge p7-badge ${GOOD.test(text) ? "success" : BAD.test(text) ? "danger" : "warning"}`}>{label(text)}</span>;
};

export const Heading = ({ title, subtitle, action, eyebrow = "RISK OPERATIONS" }: { title: string; subtitle: string; action?: ReactNode; eyebrow?: string }) => (
  <div className="p7-heading">
    <div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="muted">{subtitle}</p></div>
    {action}
  </div>
);

export const QueryState = ({ query, empty, count }: { query: any; empty: string; count: number }) =>
  query.isLoading ? <div className="p7-state p7-loading" role="status">Loading…</div>
    : query.isError ? <div className="p7-state p7-error" role="alert">{errorText(query.error)}</div>
    : !count ? <div className="p7-state p7-empty">{empty}</div>
    : null;

export const Pager = ({ page, totalPages, go }: { page: number; totalPages: number; go: (page: number) => void }) =>
  totalPages > 1 ? (
    <div className="button-row">
      <button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => go(page - 1)}>Previous</button>
      <span className="muted">Page {page} of {totalPages}</span>
      <button className="btn btn-secondary btn-sm" disabled={page >= totalPages} onClick={() => go(page + 1)}>Next</button>
    </div>
  ) : null;

/** Which rules fired and how many points each added. */
export const Factors = ({ reasons }: { reasons?: Row[] }) =>
  reasons?.length ? (
    <div style={{ display: "grid", gap: 6 }}>
      {reasons.map((r) => (
        <div key={r.ruleId}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 13 }}>
            <span title={r.description}><strong>{label(r.ruleId)}</strong> <span className="muted">{r.description}</span></span>
            <strong>+{r.points}</strong>
          </div>
          <div className="bar-grow" style={{ height: 5, borderRadius: 3, background: "rgba(127,127,127,.2)" }}>
            <div className="bar-grow" style={{ height: 5, borderRadius: 3, width: `${Math.min(100, r.points)}%`, background: "#d97706" }} />
          </div>
        </div>
      ))}
    </div>
  ) : <p className="muted">No rule details recorded.</p>;

export const Dialog = ({ title, close, children }: { title: string; close: () => void; children: ReactNode }) => (
  <div className="p7-modal-backdrop">
    <div className="p7-modal" role="dialog" aria-label={title} style={{ maxHeight: "88vh", overflowY: "auto", width: "min(760px, 94vw)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <h2>{title}</h2>
        <button className="btn btn-secondary btn-sm" onClick={close}>Close</button>
      </div>
      {children}
    </div>
  </div>
);

/** Asks for a written reason before an action. */
export function TextDialog({ title, hint, field, min = 0, submit, busy, close, onSubmit }: {
  title: string; hint?: string; field: string; min?: number; submit: string; busy: boolean;
  close: () => void; onSubmit: (text: string) => void;
}) {
  const [text, setText] = useState("");
  return (
    <Dialog title={title} close={close}>
      {hint && <p className="muted">{hint}</p>}
      <label>{field}<textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} /></label>
      {min > 0 && <small className="muted">At least {min} characters.</small>}
      <div className="button-row">
        <button className="btn btn-primary" disabled={busy || text.trim().length < min} onClick={() => onSubmit(text.trim())}>{submit}</button>
      </div>
    </Dialog>
  );
}

/** Freeze or release request for one account; a second admin has to approve it. */
export function FreezeDialog({ accountNumber, action = "FREEZE", fraudCaseId, close }: {
  accountNumber: string; action?: "FREEZE" | "UNFREEZE"; fraudCaseId?: string; close: () => void;
}) {
  const write = useWrite(close);
  return (
    <TextDialog
      title={`${action === "FREEZE" ? "Request freeze" : "Request release"} · ${accountNumber}`}
      hint="Nothing changes until an admin other than you approves this request."
      field="Reason" min={10} submit="Send request" busy={write.isPending} close={close}
      onSubmit={(reason) => write.mutate({
        url: "/admin/account-freezes",
        body: { accountNumber, action, reason, ...(fraudCaseId && { fraudCaseId }) },
        message: "Request sent for approval.",
      })}
    />
  );
}
