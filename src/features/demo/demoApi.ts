import { api } from "../../lib/api/apiClient";
import { unwrapApiData } from "../../lib/api/apiTypes";

export type DemoAccount = { key: string; name: string; email: string; role: string; isSuperAdmin?: boolean };
export type DemoMail = { subject: string; code: string | null; text: string; sentAt: string };

const EMAIL_KEY = "demo-email";
const EVENT = "demo-email-changed";

/** The demo account being used in this tab, so the inbox knows what to show. */
export const demoEmailStore = {
  get: (): string => { try { return sessionStorage.getItem(EMAIL_KEY) ?? ""; } catch { return ""; } },
  set: (email: string) => {
    try { sessionStorage.setItem(EMAIL_KEY, email); } catch { /* storage unavailable */ }
    window.dispatchEvent(new CustomEvent(EVENT, { detail: email }));
  },
  subscribe: (listener: (email: string) => void) => {
    const handle = (event: Event) => listener((event as CustomEvent<string>).detail);
    window.addEventListener(EVENT, handle);
    return () => window.removeEventListener(EVENT, handle);
  },
};

export const demoApi = {
  /** Null when the server is not in demo mode. */
  async accounts(): Promise<{ password: string; accounts: DemoAccount[] } | null> {
    try {
      return unwrapApiData<{ password: string; accounts: DemoAccount[] }>(await api.get("/demo/accounts"));
    } catch (error) {
      if ((error as { response?: { status?: number } }).response?.status === 404) return null;
      throw error;
    }
  },
  async inbox(email: string): Promise<DemoMail[]> {
    return unwrapApiData<{ messages: DemoMail[] }>(await api.get("/demo/inbox", { params: { email } })).messages;
  },
};
