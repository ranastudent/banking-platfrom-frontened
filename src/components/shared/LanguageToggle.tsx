import { Languages } from "lucide-react";
import { chooseLanguage, useLanguage } from "../../i18n/language";

/** Switches every text on screen between English and Bengali. */
export function LanguageToggle({ className = "theme-switch" }: { className?: string }) {
  const language = useLanguage();
  const next = language === "bn" ? "en" : "bn";
  return (
    // translate="no": the button names the other language in that language.
    <button type="button" translate="no" className={`language-switch ${className}`} lang={next}
      onClick={() => chooseLanguage(next)}
      aria-label={next === "bn" ? "বাংলায় দেখুন (Show in Bengali)" : "Show in English (ইংরেজিতে দেখুন)"}
      title={next === "bn" ? "বাংলায় দেখুন" : "Show in English"}>
      <Languages size={17} />
      <span>{next === "bn" ? "বাংলা" : "English"}</span>
    </button>
  );
}
