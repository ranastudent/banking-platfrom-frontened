import { Dialog } from "../../features/risk/shared";

export type PendingDecision = { id: string; decision: "APPROVED" | "REJECTED"; summary: string; cancel?: boolean };

/** Asks once more before an approval or rejection is recorded. */
export function ConfirmDecision({ pending, busy, close, onConfirm }: {
  pending: PendingDecision | null; busy: boolean; close: () => void; onConfirm: (pending: PendingDecision) => void;
}) {
  if (!pending) return null;
  const verb = pending.cancel ? "Cancel request" : pending.decision === "APPROVED" ? "Approve" : "Reject";
  const confirmLabel = pending.cancel ? "Confirm cancellation" : pending.decision === "APPROVED" ? "Confirm approval" : "Confirm rejection";
  return (
    <Dialog title={`${verb}: ${pending.summary}`} close={close}>
      <p className="muted">
        {pending.decision === "APPROVED"
          ? "The change takes effect as soon as you confirm."
          : "The request is closed and nothing changes."}
      </p>
      <div className="button-row">
        <button type="button" className="btn btn-secondary" onClick={close} disabled={busy}>Go back</button>
        <button type="button" className={pending.decision === "APPROVED" ? "btn btn-primary" : "btn btn-danger"} disabled={busy}
          onClick={() => onConfirm(pending)}>{busy ? "Saving…" : confirmLabel}</button>
      </div>
    </Dialog>
  );
}
