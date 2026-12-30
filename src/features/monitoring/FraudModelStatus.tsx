import { useEffect, useState } from "react";
import { api } from "../../lib/api/apiClient";
import { unwrapApiData } from "../../lib/api/apiTypes";

type Answer = { status: "off" | "ready" | "waking" | "unavailable"; healthUrl: string | null };

const WHILE_WAKING_MS = 8_000;
const AFTER_GIVING_UP_MS = 60_000;
const READY_SHOWN_MS = 6_000;

const TEXT = {
  waking: "Fraud model is waking up. This takes about a minute; you can carry on.",
  ready: "Fraud model is ready.",
  unavailable: "Fraud model is not available right now. Everything else works.",
};

/**
 * The optional scoring service sleeps on a free server. Signing in wakes it:
 * the server pings it, and so does this browser. A short line says when it is
 * back. Nothing waits for it.
 */
export function FraudModelStatus() {
  const [shown, setShown] = useState<keyof typeof TEXT | null>(null);

  useEffect(() => {
    let stopped = false;
    let timer: number | undefined;
    let pinged = false;
    let waited = false;

    const check = async () => {
      try {
        const { status, healthUrl } = unwrapApiData<Answer>(await api.get("/fraud-model/status"));
        if (stopped || status === "off") return;
        // Only to wake it: the answer is not readable across sites.
        if (healthUrl && !pinged) {
          pinged = true;
          void fetch(healthUrl, { mode: "no-cors", cache: "no-store" }).catch(() => undefined);
        }
        if (status === "ready") {
          if (!waited) return;
          setShown("ready");
          timer = window.setTimeout(() => setShown(null), READY_SHOWN_MS);
          return;
        }
        waited = true;
        setShown(status);
        timer = window.setTimeout(check, status === "waking" ? WHILE_WAKING_MS : AFTER_GIVING_UP_MS);
      } catch (error) {
        // An older server has no such page; anything else is tried again.
        if (!stopped && (error as { response?: { status?: number } }).response?.status !== 404) {
          timer = window.setTimeout(check, AFTER_GIVING_UP_MS);
        }
      }
    };

    void check();
    return () => { stopped = true; window.clearTimeout(timer); };
  }, []);

  if (!shown) return null;
  return <p className={`model-status model-status-${shown}`} role="status">{TEXT[shown]}</p>;
}
