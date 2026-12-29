import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { authApi } from "../../features/auth/authApi";
import type { AuthUser, LoginPayload, RegisterPayload, StaffOtpChallenge, VerifyEmailPayload } from "../../features/auth/auth.types";
import { tokenStorage } from "../../lib/api/tokenStorage";

type AuthContextValue = {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  login: (payload: LoginPayload) => Promise<AuthUser | StaffOtpChallenge>;
  verifyLoginOtp: (challengeId: string, otp: string) => Promise<AuthUser>;
  loginWithPasskey: () => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<unknown>;
  verifyEmail: (payload: VerifyEmailPayload) => Promise<unknown>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
};
const AuthContext = createContext<AuthContextValue | undefined>(undefined);

/** The sign-in answer has only the basics; the profile adds name and super admin. */
const withProfile = async (basic: AuthUser): Promise<AuthUser> => {
  try { return { ...basic, ...(await authApi.profile()) }; } catch { return basic; }
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  const refreshUser = useCallback(async () => {
    const current = await withProfile(await authApi.me());
    setUser(current);
  }, []);

  useEffect(() => {
    let active = true;
    const initialize = async () => {
      if (!tokenStorage.getAccessToken() && !tokenStorage.getRefreshToken()) {
        if (active) setIsInitializing(false);
        return;
      }
      try {
        const current = await withProfile(await authApi.me());
        if (active) setUser(current);
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setIsInitializing(false);
      }
    };
    const onExpired = () => setUser(null);
    window.addEventListener("banking:session-expired", onExpired);
    void initialize();
    return () => {
      active = false;
      window.removeEventListener("banking:session-expired", onExpired);
    };
  }, []);

  const login = useCallback(async (payload: LoginPayload) => {
    const result = await authApi.login(payload);
    if ("otpRequired" in result) return result;
    const full = await withProfile(result.user);
    setUser(full);
    return full;
  }, []);
  const verifyLoginOtp = useCallback(async (challengeId: string, otp: string) => {
    const result = await authApi.verifyLoginOtp(challengeId, otp);
    const full = await withProfile(result.user);
    setUser(full);
    return full;
  }, []);
  const loginWithPasskey = useCallback(async () => {
    const result = await authApi.passkeySignIn();
    const full = await withProfile(result.user);
    setUser(full);
    return full;
  }, []);
  const register = useCallback((payload: RegisterPayload) => authApi.register(payload), []);
  const verifyEmail = useCallback((payload: VerifyEmailPayload) => authApi.verifyEmail(payload), []);
  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo(() => ({
    user, isAuthenticated: Boolean(user), isInitializing, login, verifyLoginOtp, loginWithPasskey, register, verifyEmail, logout, refreshUser,
  }), [user, isInitializing, login, verifyLoginOtp, loginWithPasskey, register, verifyEmail, logout, refreshUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
