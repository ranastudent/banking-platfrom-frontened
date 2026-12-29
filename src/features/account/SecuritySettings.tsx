import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { browserSupportsWebAuthn, startRegistration } from "@simplewebauthn/browser";
import { Fingerprint, LaptopMinimal, LogOut, Smartphone, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { api } from "../../lib/api/apiClient";
import { unwrapApiData } from "../../lib/api/apiTypes";
import { normalizeApiError } from "../../lib/api/apiError";
import { useAuth } from "../../app/providers/AuthProvider";

type Session = { id: string; deviceLabel: string; ipAddress: string | null; method: string; createdAt: string; lastUsedAt: string; current: boolean };
type SessionList = { sharedDemoAccount: boolean; sessions: Session[] };
type Passkey = { id: string; name: string; createdAt: string; lastUsedAt: string | null; deviceType: string | null; backedUp: boolean };

const when = (value: string | null) => (value ? new Date(value).toLocaleString() : "—");
const METHOD: Record<string, string> = { PASSWORD: "Password", PASSWORD_AND_CODE: "Password + sign-in code", PASSKEY: "Passkey" };
const errorText = (error: unknown) => normalizeApiError(error).message;
const isPhone = (label: string) => /iPhone|iPad|Android/.test(label);

/** Every browser or app where this account is signed in, with a way to sign each out. */
export function SignedInDevices() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const list = useQuery<SessionList>({
    queryKey: ["my-sessions"],
    queryFn: async () => unwrapApiData<SessionList>(await api.get("/users/me/sessions")),
  });
  const signOutOne = useMutation({
    mutationFn: async (session: Session) => unwrapApiData(await api.delete(`/users/me/sessions/${session.id}`)),
    onSuccess: async (_result, session) => {
      if (session.current) {
        toast.success("This device was signed out.");
        await logout().catch(() => undefined);
        navigate("/login");
        return;
      }
      toast.success(`${session.deviceLabel} was signed out.`);
      await qc.invalidateQueries({ queryKey: ["my-sessions"] });
    },
    onError: (error) => toast.error(errorText(error)),
  });
  const signOutOthers = useMutation({
    mutationFn: async () => unwrapApiData<{ signedOut: number }>(await api.post("/users/me/sessions/sign-out-others")),
    onSuccess: async (result) => {
      toast.success(result.signedOut === 0 ? "No other device was signed in." : `Signed out: ${result.signedOut}`);
      await qc.invalidateQueries({ queryKey: ["my-sessions"] });
    },
    onError: (error) => toast.error(errorText(error)),
  });
  const sessions = list.data?.sessions ?? [];
  const others = sessions.filter((s) => !s.current).length;

  return (
    <article className="portal-card p6-panel">
      <h2>Signed-in devices</h2>
      <p className="muted">Each browser or phone where you are signed in. If you do not recognise one, sign it out and change your password.</p>
      {list.data?.sharedDemoAccount && (
        <div className="p6-info-box" role="note">This demo account is shared, so you see only the sign-ins from this browser.</div>
      )}
      {list.isLoading ? <p className="muted">Loading…</p> : list.isError ? <p className="p6-error-text" role="alert">{errorText(list.error)}</p> : (
        <ul className="sec-list">
          {sessions.map((session) => (
            <li key={session.id} className="sec-item">
              <span className="sec-icon" aria-hidden="true">{isPhone(session.deviceLabel) ? <Smartphone size={18} /> : <LaptopMinimal size={18} />}</span>
              <div className="sec-text">
                <strong>{session.deviceLabel}{session.current && <span className="sec-badge">This device</span>}</strong>
                <small>Signed in with: {METHOD[session.method] ?? session.method}{session.ipAddress ? ` · IP ${session.ipAddress}` : ""}</small>
                <small>Last active: {when(session.lastUsedAt)} · Signed in: {when(session.createdAt)}</small>
              </div>
              <button type="button" className="btn btn-secondary" disabled={signOutOne.isPending} onClick={() => signOutOne.mutate(session)}>
                <LogOut size={15} /> Sign out
              </button>
            </li>
          ))}
        </ul>
      )}
      {others > 0 && (
        <button type="button" className="btn btn-primary" disabled={signOutOthers.isPending} onClick={() => signOutOthers.mutate()}>
          {signOutOthers.isPending ? "Signing out…" : "Sign out all other devices"}
        </button>
      )}
    </article>
  );
}

/** Add, list and remove passkeys (fingerprint, face or device PIN). */
export function PasskeysPanel() {
  const qc = useQueryClient();
  const supported = browserSupportsWebAuthn();
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const list = useQuery<Passkey[]>({
    queryKey: ["my-passkeys"],
    queryFn: async () => unwrapApiData<Passkey[]>(await api.get("/users/me/passkeys")),
  });
  const add = useMutation({
    mutationFn: async () => {
      const start = unwrapApiData<{ challengeId: string; options: Parameters<typeof startRegistration>[0]["optionsJSON"] }>(
        await api.post("/users/me/passkeys/registration-options", { currentPassword: password }),
      );
      const response = await startRegistration({ optionsJSON: start.options });
      return unwrapApiData<Passkey>(await api.post("/users/me/passkeys", { challengeId: start.challengeId, name: name.trim() || undefined, response }));
    },
    onSuccess: async () => {
      toast.success("Passkey added. Next time choose \"Sign in with a passkey\".");
      setPassword("");
      setName("");
      await qc.invalidateQueries({ queryKey: ["my-passkeys"] });
    },
    onError: (error) => {
      const errName = (error as { name?: string })?.name;
      toast.error(errName === "NotAllowedError" || errName === "AbortError" ? "Adding the passkey was cancelled." : errorText(error));
    },
  });
  const remove = useMutation({
    mutationFn: async (passkey: Passkey) => unwrapApiData(await api.delete(`/users/me/passkeys/${passkey.id}`)),
    onSuccess: async () => {
      toast.success("Passkey removed.");
      await qc.invalidateQueries({ queryKey: ["my-passkeys"] });
    },
    onError: (error) => toast.error(errorText(error)),
  });
  const passkeys = list.data ?? [];

  return (
    <article className="portal-card p6-panel">
      <h2>Passkeys</h2>
      <p className="muted">
        Sign in with your fingerprint, face or device PIN instead of a password and code. The key stays on your device and works only on this
        website, so a fake site cannot use it.
      </p>
      {list.isLoading ? <p className="muted">Loading…</p> : passkeys.length === 0 ? <p className="muted">No passkeys yet.</p> : (
        <ul className="sec-list">
          {passkeys.map((passkey) => (
            <li key={passkey.id} className="sec-item">
              <span className="sec-icon" aria-hidden="true"><Fingerprint size={18} /></span>
              <div className="sec-text">
                <strong>{passkey.name}</strong>
                <small>Added: {when(passkey.createdAt)} · Last used: {when(passkey.lastUsedAt)}{passkey.backedUp ? " · Synced to your other devices" : ""}</small>
              </div>
              <button type="button" className="btn btn-secondary" disabled={remove.isPending} onClick={() => remove.mutate(passkey)}>
                <Trash2 size={15} /> Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      {supported ? (
        <form className="p6-form" onSubmit={(e) => { e.preventDefault(); add.mutate(); }}>
          <label>Name (optional)<input maxLength={60} placeholder="For example: My laptop" value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label>Current password<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /><small>Needed to add a passkey.</small></label>
          <button className="btn btn-primary" disabled={add.isPending}>{add.isPending ? "Waiting for your device…" : "Add a passkey"}</button>
        </form>
      ) : (
        <p className="muted">This browser does not support passkeys.</p>
      )}
    </article>
  );
}
