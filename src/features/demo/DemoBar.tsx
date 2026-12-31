import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Inbox, X } from "lucide-react";
import { useAuth } from "../../app/providers/AuthProvider";
import { demoApi, demoEmailStore } from "./demoApi";
import { tokenStorage } from "../../lib/api/tokenStorage";
import { useDemoAccounts } from "./useDemo";
import { t } from "../../i18n/translator";

/** Notice and on-screen inbox. Renders nothing unless the server is in demo mode. */
export function DemoBar() {
  const demo = useDemoAccounts().data;
  const { user } = useAuth();
  const [chosen, setChosen] = useState(demoEmailStore.get);
  const [open, setOpen] = useState(false);
  const lastSeen = useRef(new Date().toISOString());

  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState("");

  useEffect(() => demoEmailStore.subscribe(setChosen), []);

  // On a phone the open inbox covers the page, so it is folded away after sign-in.
  useEffect(() => {
    if (user && window.matchMedia("(max-width: 760px)").matches) setOpen(false);
  }, [user?.email]);

  const reset = async () => {
    if (!window.confirm(t("Reset the demo? Every change made by visitors is removed and you are signed out."))) return;
    setResetting(true);
    setResetError("");
    try {
      await demoApi.reset();
      // Every account was recreated, so the old sign-in no longer exists.
      tokenStorage.clear();
      window.location.assign("/login");
    } catch (error) {
      const response = (error as { response?: { data?: { error?: { message?: string } } } }).response;
      setResetError(response?.data?.error?.message ?? "The demo could not be reset. Please try again.");
      setResetting(false);
    }
  };

  const wanted = (user?.email ?? chosen).toLowerCase();
  const email = demo?.accounts.some((account) => account.email === wanted) ? wanted : "";

  const messages = useQuery({
    queryKey: ["demo", "inbox", email],
    queryFn: () => demoApi.inbox(email),
    enabled: Boolean(email),
    refetchInterval: 3000,
  }).data ?? [];

  // Open by itself when a new one-time code arrives.
  const latestCode = messages.find((message) => message.code);
  useEffect(() => {
    if (latestCode && latestCode.sentAt > lastSeen.current) {
      lastSeen.current = latestCode.sentAt;
      setOpen(true);
    }
  }, [latestCode]);

  if (!demo) return null;

  return (
    <>
      <div className="demo-notice" role="note">
        Demo project. No real money. Please do not enter real personal information.
        {demo.resetEnabled && (
          <button type="button" className="demo-reset" onClick={reset} disabled={resetting}>
            {resetting ? "Resetting…" : "Reset demo"}
          </button>
        )}
        {resetError && <span role="alert"> {resetError}</span>}
      </div>
      {email && (
        <div className="demo-inbox">
          {open && (
            <section className="demo-inbox-panel" aria-label="Demo inbox">
              <header>
                <strong>Demo inbox</strong>
                <button type="button" onClick={() => setOpen(false)} aria-label="Close demo inbox"><X size={16} /></button>
              </header>
              <p className="demo-inbox-hint">Email for {email} appears here instead of being sent.</p>
              {messages.length === 0 && <p>No messages yet.</p>}
              <ul>
                {messages.map((message) => (
                  <li key={message.sentAt + message.subject}>
                    <span>{message.subject}</span>
                    {message.code
                      ? <b className="demo-code">{message.code}</b>
                      : <small>{message.text.slice(0, 140)}</small>}
                    <time>{new Date(message.sentAt).toLocaleTimeString()}</time>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <button type="button" className="demo-inbox-button" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
            <Inbox size={18} /> {open ? "Hide demo inbox" : "Show demo inbox"}
          </button>
        </div>
      )}
    </>
  );
}
