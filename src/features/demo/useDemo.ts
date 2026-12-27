import { useQuery } from "@tanstack/react-query";
import { demoApi } from "./demoApi";

export const useDemoAccounts = () =>
  useQuery({ queryKey: ["demo", "accounts"], queryFn: demoApi.accounts, staleTime: Infinity, retry: 2 });
