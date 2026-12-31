import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";
import { useAuth } from "../../app/providers/AuthProvider";

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISSED = "banking.install.dismissed";

// Chrome can fire this before React has mounted, so it is caught at import time.
let pending: InstallEvent | null = null;
const listeners = new Set<() => void>();
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  pending = event as InstallEvent;
  listeners.forEach((notify) => notify());
});
window.addEventListener("appinstalled", () => {
  pending = null;
  listeners.forEach((notify) => notify());
});

const isInstalled = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

// iPhone and iPad have no install event; the user adds the app from the Share menu.
const isIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

const wasDismissed = () => {
  try { return sessionStorage.getItem(DISMISSED) === "1"; } catch { return false; }
};

export function InstallPrompt() {
  const { isAuthenticated } = useAuth();
  const [event, setEvent] = useState(pending);
  const [hidden, setHidden] = useState(wasDismissed);

  useEffect(() => {
    const update = () => setEvent(pending);
    update();
    listeners.add(update);
    return () => { listeners.delete(update); };
  }, []);

  // Offered before sign-in only, so it never covers the menu or forms inside the app.
  if (isAuthenticated || hidden || isInstalled() || (!event && !isIos())) return null;

  const dismiss = () => {
    try { sessionStorage.setItem(DISMISSED, "1"); } catch { /* storage unavailable */ }
    setHidden(true);
  };

  const install = async () => {
    if (!event) return;
    await event.prompt();
    await event.userChoice;
    pending = null;
    setEvent(null);
  };

  return (
    <aside className="install-bar" aria-label="Install app">
      <Download size={18} aria-hidden="true" />
      {event ? (
        <>
          <span>Use this demo like an app</span>
          <button type="button" className="install-bar-action" onClick={() => void install()}>Install app</button>
        </>
      ) : (
        <span>To install: tap Share, then Add to Home Screen</span>
      )}
      <button type="button" className="install-bar-close" onClick={dismiss} aria-label="Close"><X size={16} /></button>
    </aside>
  );
}
