import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { API_BASE_URL, SERVER_UNAVAILABLE_EVENT } from "../../lib/api/apiClient";
import { SleepyBear, type BearPhase } from "./SleepyBear";

// The free host puts the server to sleep after 15 minutes without requests.
const SLEEPS_AFTER_MS = 14 * 60 * 1000;
const RETRY_MS = 3_000;
// An answer this quick means the server was awake, so nothing is shown.
const QUIET_MS = 1_500;
// These pages can be read while the server is still starting.
const readableWithoutServer = () => ["/", "/about"].includes(window.location.pathname);
// A sleeping free server usually answers within about a minute.
const EXPECTED_SECONDS = 60;
// How long the bear waves once the server answers.
const AWAKE_MS = 1_400;
const FACT_MS = 6_000;
const FACTS = [
  "There are six roles: customer, support, risk analyst, admin, super admin and auditor, each with its own screens.",
  "Every money movement needs a one-time code, so a password alone cannot move money.",
  "Large or unusual transfers wait for a person to check them before any money moves.",
  "Sensitive changes need a second person to approve them (maker-checker).",
  "Rules and a machine-learning model score transfers for fraud; the model runs in shadow mode.",
  "Every sensitive action is written to an audit log that the auditor can review.",
  "All money here is pretend. Use the ready-made demo accounts; no real details are needed.",
];


/** True when the server can answer and its sample data is in place. */
const probe = async (): Promise<boolean> => {
  try {
    const response = await axios.get(`${API_BASE_URL}/demo/accounts`, {
      timeout: 30_000,
      // 404 is a server that is not in demo mode: it is awake all the same.
      validateStatus: (status) => status === 200 || status === 404 || status === 429,
    });
    return response.data?.data?.resetting !== true;
  } catch {
    return false;
  }
};

/**
 * Waits for a sleeping server and tries again by itself, so nobody has to
 * refresh the page. At first the app is held back; later the screen only covers
 * it, so whatever was typed stays.
 */
export function ServerGate({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [started, setStarted] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [justWoke, setJustWoke] = useState(false);
  const [fact, setFact] = useState(0);
  const checking = useRef(false);
  const hasStarted = useRef(false);
  const lastAnswer = useRef(Date.now());

  const check = useCallback(async () => {
    if (checking.current) return;
    checking.current = true;
    let slow = false;
    const timer = window.setTimeout(() => { slow = true; setWaiting(true); }, QUIET_MS);
    while (!(await probe())) {
      slow = true;
      setWaiting(true);
      await new Promise((resolve) => window.setTimeout(resolve, RETRY_MS));
    }
    window.clearTimeout(timer);
    lastAnswer.current = Date.now();
    if (slow) {
      setJustWoke(true);
      window.setTimeout(() => setJustWoke(false), AWAKE_MS);
    }
    setWaiting(false);
    // Load again whatever failed while the server was away.
    if (slow) void queryClient.invalidateQueries();
    hasStarted.current = true;
    setStarted(true);
    checking.current = false;
  }, [queryClient]);

  useEffect(() => {
    void check();
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastAnswer.current > SLEEPS_AFTER_MS) void check();
    };
    const onUnavailable = () => { void check(); };
    const onAnswer = () => { lastAnswer.current = Date.now(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(SERVER_UNAVAILABLE_EVENT, onUnavailable);
    window.addEventListener("banking:server-answered", onAnswer);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(SERVER_UNAVAILABLE_EVENT, onUnavailable);
      window.removeEventListener("banking:server-answered", onAnswer);
    };
  }, [check]);

  useEffect(() => {
    if (!waiting) return;
    setSeconds(0);
    const since = Date.now();
    const tick = window.setInterval(() => setSeconds(Math.round((Date.now() - since) / 1000)), 1000);
    const facts = window.setInterval(() => setFact((n) => (n + 1) % FACTS.length), FACT_MS);
    return () => { window.clearInterval(tick); window.clearInterval(facts); };
  }, [waiting]);

  // Before the first answer, the information pages stay readable.
  const reading = !started && readableWithoutServer();
  const open = started || reading;
  const shown = waiting || justWoke;
  const phase: BearPhase = !waiting ? "awake" : seconds < 18 ? "sleep" : "stir";
  const left = Math.max(0, EXPECTED_SECONDS - seconds);
  const countdown = left > 0 ? `About ${left} seconds left` : "Almost there, just a little longer…";
  const progress = `${Math.min(95, Math.round((seconds / EXPECTED_SECONDS) * 95))}%`;
  const bar = <div className="bear-progress" aria-hidden="true"><span style={{ width: waiting ? progress : "100%" }} /></div>;

  const screen = (
    <div className={open ? "server-wait server-wait-over" : "server-wait"}>
      <div className="system-card bear-card" role="status">
        <SleepyBear phase={phase} />
        {waiting ? (
          <>
            <h1>The server is waking up</h1>
            <p>This demo runs on a free server that goes to sleep when no one has used it for 15 minutes. It was asleep, and because you just came in, it is now slowly waking up.</p>
            <p>Please wait. The page opens by itself; you do not need to refresh.</p>
          </>
        ) : (
          <h1>The server is awake!</h1>
        )}
        <div className="bear-countdown">
          {waiting && <strong>{countdown}</strong>}
          {bar}
        </div>
        {waiting && (
          <div className="bear-facts">
            <small>While you wait</small>
            <p key={fact}>{FACTS[fact]}</p>
            <div className="bear-dots" aria-hidden="true">{FACTS.map((f, i) => <i key={f} className={i === fact ? "on" : ""} />)}</div>
          </div>
        )}
      </div>
    </div>
  );

  const corner = (
    <div className="bear-corner" role="status">
      <SleepyBear phase={phase} />
      <div>
        <strong>{waiting ? "The server is waking up" : "The server is awake!"}</strong>
        {waiting && <><span>{countdown}</span> <span>You can keep reading.</span></>}
        {bar}
      </div>
    </div>
  );

  // Signing in is checked only once the server has answered.
  return (
    <>
      {/* The key loads the app afresh once, if it was shown before the server was ready. */}
      <div key={started ? "ready" : "early"} style={{ display: "contents" }}>{open ? children : null}</div>
      {/* The information pages only get a small card, so they stay readable. */}
      {shown && (readableWithoutServer() ? corner : screen)}
    </>
  );
}
