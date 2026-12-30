import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { API_BASE_URL, SERVER_UNAVAILABLE_EVENT } from "../../lib/api/apiClient";

// The free host puts the server to sleep after 15 minutes without requests.
const SLEEPS_AFTER_MS = 14 * 60 * 1000;
const RETRY_MS = 3_000;
// An answer this quick means the server was awake, so nothing is shown.
const QUIET_MS = 1_500;
// These pages can be read while the server is still starting.
const readableWithoutServer = () => ["/", "/about"].includes(window.location.pathname);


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
    return () => window.clearInterval(tick);
  }, [waiting]);

  // Before the first answer, the information pages stay readable.
  const reading = !started && readableWithoutServer();
  const open = started || reading;
  const screen = (
    <div className={open ? "server-wait server-wait-over" : "server-wait"}>
      <div className="system-card" role="status">
        <span className="server-wait-spinner" aria-hidden="true" />
        <h1>Getting the demo ready</h1>
        <p>This demo runs on a free server that sleeps when no one is using it. Starting it and preparing the sample data usually takes about a minute.</p>
        <p>The page opens by itself. You do not need to refresh.</p>
        <p className="server-wait-time">{`Waiting ${seconds} seconds`}</p>
      </div>
    </div>
  );

  // Signing in is checked only once the server has answered.
  return (
    <>
      {/* The key loads the app afresh once, if it was shown before the server was ready. */}
      <div key={started ? "ready" : "early"} style={{ display: "contents" }}>{open ? children : null}</div>
      {waiting && !reading && screen}
      {waiting && reading && (
        <div className="server-wait-note" role="status">Starting the server. You can keep reading.</div>
      )}
    </>
  );
}
