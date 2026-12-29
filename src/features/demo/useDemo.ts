import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../app/providers/AuthProvider";
import { demoApi } from "./demoApi";

export const useDemoAccounts = () =>
  useQuery({ queryKey: ["demo", "accounts"], queryFn: demoApi.accounts, staleTime: Infinity, retry: 2 });

/** Where the signed-in person's one-time codes arrive, in words for the screen. */
export function useCodeDestination(): string {
  const demo = useDemoAccounts().data;
  const { user } = useAuth();
  const email = String(user?.email ?? "").toLowerCase();
  return demo?.accounts.some((account) => account.email === email)
    ? "the demo inbox (bottom right of the screen)"
    : "your registered email";
}
