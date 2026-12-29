import { useSyncExternalStore } from "react";
import { getLanguage, onLanguageChange, setLanguage, type Language } from "./translator";

const KEY = "banking.language";

/** Applies the language saved on this device. Call once before the app renders. */
export function startLanguage() {
  let saved: string | null = null;
  try { saved = localStorage.getItem(KEY); } catch { /* storage unavailable */ }
  setLanguage(saved === "bn" ? "bn" : "en");
}

export function chooseLanguage(next: Language) {
  try { localStorage.setItem(KEY, next); } catch { /* storage unavailable */ }
  setLanguage(next);
}

export const useLanguage = (): Language => useSyncExternalStore(onLanguageChange, getLanguage, getLanguage);
