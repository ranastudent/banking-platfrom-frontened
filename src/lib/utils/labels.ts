/*
 * Words people read instead of the codes the API uses
 * ("PAYPAL" → "PayPal", "FAMILY_SUPPORT" → "Family support", "PHASE32_RULE" → "Transfer risk rules").
 */

const PROVIDERS: Record<string, string> = {
  BKASH: "bKash",
  NAGAD: "Nagad",
  ROCKET: "Rocket",
  STRIPE: "Card (Visa / Mastercard)",
  WISE: "Wise",
  PAYPAL: "PayPal",
  PAYONEER: "Payoneer",
  BANK_TRANSFER: "Bank transfer",
  CARD: "Card payment",
  INTERNAL: "This bank",
};

export const providerName = (code?: string | null): string =>
  code ? PROVIDERS[code.toUpperCase()] ?? humanize(code) : "—";

/** "FAMILY_SUPPORT" → "Family support". Leaves ordinary text alone. */
export const humanize = (code?: string | null): string => {
  if (!code) return "—";
  if (!/^[A-Z0-9_]+$/.test(code)) return code;
  const words = code.replaceAll("_", " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/* Internal engine names (some carry a build phase) that staff should not have to decode. */
const SOURCES: Record<string, string> = {
  PHASE32_RULE: "Transfer risk rules",
  PHASE32_RISK_ENGINE: "Transfer risk rules",
  PHASE32: "Transfer risk rules",
  PHASE33_MONITORING: "Activity monitoring",
  PHASE33: "Activity monitoring",
  STATISTICAL_ANOMALY: "Unusual activity check",
  FRAUD_MODEL: "Fraud model",
  MANUAL_REVIEW: "Manual review",
  TRANSACTION_VALIDATION: "Transaction checks",
};

/** True for an engine name that has a friendly name above. */
export const isSourceCode = (code?: string | null): boolean => Boolean(code && SOURCES[code.toUpperCase()]);

export const sourceName = (code?: string | null): string =>
  code ? SOURCES[code.toUpperCase()] ?? humanize(code) : "—";

/** How a saved recipient is reached, without repeating "INTERNAL". */
export const beneficiaryRoute = (type?: string | null, provider?: string | null): string =>
  type === "INTERNAL" || !provider || provider === "INTERNAL" ? "Account at this bank" : `Paid out via ${providerName(provider)}`;
