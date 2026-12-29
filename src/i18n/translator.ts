import bn from "./bn.json";

/**
 * Shows the whole app in Bengali without changing any component. The pages are
 * written in English; while Bengali is on, every piece of English text on the
 * screen (and placeholders, tooltips and screen-reader labels) that has an entry
 * in bn.json is swapped for its translation, and swapped back when English is
 * chosen again. Data such as names, amounts and account numbers has no entry,
 * so it is never changed.
 *
 * Entries may contain {0}, {1}… for parts that vary, such as a count or a name.
 */
export type Language = "en" | "bn";

const ATTRIBUTES = ["placeholder", "title", "aria-label"] as const;
const SKIP = "script, style, noscript, textarea, code, kbd, [translate='no'], [contenteditable='true']";

const exact = new Map<string, string>(Object.entries(bn as Record<string, string>));

type Pattern = { re: RegExp; out: string; probe: string };
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const patterns: Pattern[] = [...exact.entries()]
  .filter(([key]) => /\{\d\}/.test(key) && /[A-Za-z]{2}/.test(key.replace(/\{\d\}/g, "")))
  .map(([key, out]) => {
    const parts = key.split(/\{\d\}/);
    const order = [...key.matchAll(/\{(\d)\}/g)].map((m) => m[1]);
    // Re-number the output so {n} refers to the nth capture.
    let mapped = out;
    order.forEach((n, i) => { mapped = mapped.replace(`{${n}}`, `\u0000${i}\u0000`); });
    mapped = mapped.replace(/\u0000(\d)\u0000/g, "{$1}");
    return {
      re: new RegExp(`^${parts.map(escape).join("(.*?)")}$`, "s"),
      out: mapped,
      probe: parts.reduce((a, b) => (b.length > a.length ? b : a), "").trim(),
    };
  })
  .sort((a, b) => b.probe.length - a.probe.length);

const normalize = (text: string) => text.replace(/\s+/g, " ").trim();

/** Bengali for one piece of English text, or null when there is none. */
export function translateText(text: string): string | null {
  const key = normalize(text);
  if (!key || !/[A-Za-z]/.test(key)) return null;
  const hit = exact.get(key);
  if (hit !== undefined) return hit;
  for (const pattern of patterns) {
    if (pattern.probe && !key.includes(pattern.probe)) continue;
    const match = pattern.re.exec(key);
    if (match) return pattern.out.replace(/\{(\d)\}/g, (_, i) => { const part = match[Number(i) + 1] ?? ""; return exact.get(part.trim()) ?? part; });
  }
  return null;
}

/** Keeps the spaces around a text node so words do not run together. */
const withSpacing = (original: string, translated: string) => {
  const lead = original.match(/^\s*/)?.[0] ?? "";
  const trail = original.match(/\s*$/)?.[0] ?? "";
  return lead + translated + trail;
};

let language: Language = "en";
const listeners = new Set<(lang: Language) => void>();

/** For text the app shows outside the page, such as a confirm() box. */
export const t = (text: string): string => (language === "bn" ? translateText(text) ?? text : text);

// What the app wrote (original) and what we replaced it with (applied).
const originalText = new WeakMap<Text, string>();
const appliedText = new WeakMap<Text, string>();
const originalAttr = new WeakMap<Element, Map<string, string>>();
const appliedAttr = new WeakMap<Element, Map<string, string>>();
let originalTitle = "";

const skipped = (element: Element | null) => !element || Boolean(element.closest(SKIP));

function handleText(node: Text) {
  const current = node.nodeValue ?? "";
  if (appliedText.get(node) === current) return;
  originalText.set(node, current);
  appliedText.delete(node);
  if (language !== "bn" || skipped(node.parentElement)) return;
  const translated = translateText(current);
  if (translated === null) return;
  const next = withSpacing(current, translated);
  appliedText.set(node, next);
  node.nodeValue = next;
}

function handleAttribute(element: Element, name: string) {
  const current = element.getAttribute(name);
  if (current === null) return;
  const applied = appliedAttr.get(element) ?? new Map<string, string>();
  if (applied.get(name) === current) return;
  const originals = originalAttr.get(element) ?? new Map<string, string>();
  originals.set(name, current);
  originalAttr.set(element, originals);
  applied.delete(name);
  appliedAttr.set(element, applied);
  if (language !== "bn" || skipped(element)) return;
  const translated = translateText(current);
  if (translated === null) return;
  applied.set(name, translated);
  element.setAttribute(name, translated);
}

function handleTree(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) { handleText(root as Text); return; }
  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return;
  if (root.nodeType === Node.ELEMENT_NODE) for (const name of ATTRIBUTES) handleAttribute(root as Element, name);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeType === Node.TEXT_NODE) handleText(node as Text);
    else for (const name of ATTRIBUTES) handleAttribute(node as Element, name);
  }
}

function restoreTree(root: Node) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node as Text;
      const original = originalText.get(text);
      if (original !== undefined && appliedText.get(text) === text.nodeValue) text.nodeValue = original;
      appliedText.delete(text);
    } else {
      const element = node as Element;
      const applied = appliedAttr.get(element);
      const originals = originalAttr.get(element);
      if (!applied || !originals) continue;
      for (const [name, value] of applied) {
        if (element.getAttribute(name) === value && originals.has(name)) element.setAttribute(name, originals.get(name)!);
      }
      applied.clear();
    }
  }
}

const observer = typeof MutationObserver === "undefined" ? null : new MutationObserver((records) => {
  for (const record of records) {
    if (record.type === "characterData") handleText(record.target as Text);
    else if (record.type === "attributes" && record.attributeName) handleAttribute(record.target as Element, record.attributeName);
    else record.addedNodes.forEach(handleTree);
  }
});

export function getLanguage(): Language { return language; }

export function setLanguage(next: Language) {
  if (typeof document === "undefined") return;
  language = next;
  document.documentElement.lang = next;
  if (next === "bn") {
    originalTitle = document.title;
    document.title = translateText(originalTitle) ?? originalTitle;
    handleTree(document.body);
    observer?.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRIBUTES] });
  } else {
    observer?.disconnect();
    restoreTree(document.body);
    if (originalTitle) document.title = originalTitle;
  }
  listeners.forEach((listener) => listener(next));
}

export function onLanguageChange(listener: (lang: Language) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
