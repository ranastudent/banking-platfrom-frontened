import { startAuthentication } from "@simplewebauthn/browser";
import { api } from "../../lib/api/apiClient";
import { unwrapApiData } from "../../lib/api/apiTypes";
import { tokenStorage } from "../../lib/api/tokenStorage";
import type { AuthResult, AuthUser, LoginPayload, RegisterPayload, StaffOtpChallenge, VerifyEmailPayload } from "./auth.types";

const unwrap = <T = unknown>(response: unknown): T => unwrapApiData<T>(response);

const startSession = (result: AuthResult): AuthResult => {
  if (!result.accessToken || !result.refreshToken || !result.user) {
    throw new Error("Login response is missing user or token data.");
  }
  tokenStorage.setTokens(result.accessToken, result.refreshToken);
  return result;
};

export const authApi = {
  /** Staff get a challenge instead of a session and must send the emailed code. */
  async login(payload: LoginPayload): Promise<AuthResult | StaffOtpChallenge> {
    const result = unwrap<AuthResult | StaffOtpChallenge>(await api.post("/auth/login", payload));
    return "otpRequired" in result ? result : startSession(result);
  },
  async verifyLoginOtp(challengeId: string, otp: string): Promise<AuthResult> {
    return startSession(unwrap<AuthResult>(await api.post("/auth/login/verify-otp", { challengeId, otp })));
  },
  /** Signs in with a passkey: the device asks for a fingerprint, face or PIN. */
  async passkeySignIn(): Promise<AuthResult> {
    const start = unwrap<{ challengeId: string; options: Parameters<typeof startAuthentication>[0]["optionsJSON"] }>(
      await api.post("/auth/passkey/options"),
    );
    const response = await startAuthentication({ optionsJSON: start.options });
    try {
      return startSession(unwrap<AuthResult>(await api.post("/auth/passkey/verify", { challengeId: start.challengeId, response })));
    } catch (error) {
      // The server no longer knows this passkey (for example after a demo reset).
      // Ask the browser to drop it, so it stops offering a passkey that cannot work.
      const code = (error as { response?: { data?: { error?: { code?: string } } } }).response?.data?.error?.code;
      const signal = (window.PublicKeyCredential as unknown as {
        signalUnknownCredential?: (o: { rpId: string; credentialId: string }) => Promise<void>;
      } | undefined)?.signalUnknownCredential;
      if (code === "PASSKEY_NOT_FOUND" && signal) {
        await signal.call(window.PublicKeyCredential, { rpId: window.location.hostname, credentialId: response.id }).catch(() => undefined);
      }
      throw error;
    }
  },
  async register(payload: RegisterPayload) {
    return unwrap(await api.post("/auth/register", payload));
  },
  async verifyEmail(payload: VerifyEmailPayload) {
    return unwrap(await api.post("/auth/verify-email", payload));
  },
  async resendVerification(payload: { email: string; password: string }): Promise<unknown> {
    return unwrap(await api.post("/auth/verify-email/resend", payload));
  },
  async requestPasswordReset(email: string): Promise<unknown> {
    return unwrap(await api.post("/auth/reset-password/request", { email }));
  },
  async verifyPasswordResetOtp(email: string, otp: string): Promise<{ resetToken: string }> {
    const result = unwrap<{ resetToken?: string; token?: string }>(
      await api.post("/auth/reset-password/verify-otp", { email, otp }),
    );
    const resetToken = result.resetToken ?? result.token;
    if (!resetToken) {
      throw new Error("OTP verification response did not contain a reset token.");
    }
    return { resetToken };
  },
  async resetPassword(payload: { token: string; password: string }): Promise<unknown> {
    return unwrap(await api.post("/auth/reset-password", payload));
  },
  async me(): Promise<AuthUser> {
    return unwrap<AuthUser>(await api.get("/auth/me"));
  },

  /** Full profile, including name and whether a staff member is a super admin. */
  async profile(): Promise<AuthUser> {
    return unwrap<AuthUser>(await api.get("/users/me"));
  },
  async logout(): Promise<void> {
    const refreshToken = tokenStorage.getRefreshToken();
    try {
      if (refreshToken) await api.post("/auth/logout", { refreshToken });
    } finally {
      tokenStorage.clear();
    }
  },
};
