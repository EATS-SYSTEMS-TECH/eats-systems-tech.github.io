import { siteLocale } from "./site-locale.js";
let activeLanguage;
let messages;
let managerLanguage;
let managerMessages;

// Only Manager needs controller and organization copy. Keep public pages
// and the other products on the small, shared navigation dictionary.
export async function loadManagerCopy(language) {
  const locale = siteLocale(language);
  if (!locale || locale === "he" || locale === "en" || managerLanguage === locale) return;
  const response = await fetch(`/assets/i18n/manager/${locale.toLowerCase()}.json?v=20261225guide1`);
  if (!response.ok) throw new Error(`Manager copy could not load for ${locale} (HTTP ${response.status})`);
  const copy = await response.json();
  if (!copy || typeof copy["Overview & open"] !== "string") throw new Error(`Invalid Manager copy for ${locale}`);
  managerLanguage = locale;
  managerMessages = copy;
}

// Load only the chosen workspace language. Identifiers, sent values and user
// content never pass through this display-copy lookup.
export async function loadWorkspaceCopy(language) {
  const locale = siteLocale(language);
  if (!locale || locale === "he" || locale === "en" || activeLanguage === locale) return;
  const response = await fetch(`/assets/i18n/workspace/${locale.toLowerCase()}.json?v=20261215protected1`);
  if (!response.ok) throw new Error(`Workspace copy could not load for ${locale} (HTTP ${response.status})`);
  const copy = await response.json();
  if (!copy || typeof copy !== "object" || Array.isArray(copy) || typeof copy["Interface language"] !== "string") {
    throw new Error(`Invalid workspace copy for ${locale}`);
  }
  messages = copy;
  activeLanguage = locale;
}

// The profile has additional billing, security, and account deletion text.
export async function loadDashboardCopy(language) {
  const locale = siteLocale(language);
  if (!locale || locale === "he" || locale === "en") return;
  const [, extra] = await Promise.all([
    loadWorkspaceCopy(locale),
    fetch(`/assets/i18n/dashboard/${locale.toLowerCase()}.json?v=20261216home1`),
  ]);
  if (!extra.ok) throw new Error(`Dashboard copy could not load for ${locale} (HTTP ${extra.status})`);
  const home = await extra.json();
  if (typeof home?.["Confirm your identity"] !== "string") throw new Error(`Invalid dashboard copy for ${locale}`);
  if (activeLanguage === locale) Object.assign(messages, home);
}

// The two Founder tools share the account security flow, then add their
// directory and reservation vocabulary. No other route needs this catalog.
export async function loadFounderCopy(language) {
  const locale = siteLocale(language);
  if (!locale || locale === "he" || locale === "en") return;
  const [, response] = await Promise.all([
    loadDashboardCopy(locale),
    fetch(`/assets/i18n/founders/${locale.toLowerCase()}.json?v=20261225shutter1`),
  ]);
  if (!response.ok) throw new Error(`Founder copy could not load for ${locale} (HTTP ${response.status})`);
  const copy = await response.json();
  if (typeof copy?.["Product reservations"] !== "string") throw new Error(`Invalid Founder copy for ${locale}`);
  if (activeLanguage === locale) Object.assign(messages, copy);
}

export function workspaceText(language, hebrew, english) {
  if (language === "he") return hebrew;
  if (language === "en" || typeof english !== "string" || !english) return english;
  if (managerLanguage === language && managerMessages && Object.hasOwn(managerMessages, english)) return managerMessages[english];
  return activeLanguage === language && messages && Object.hasOwn(messages, english) ? messages[english] : english;
}

// Interpolate after translation so names, counts and device values are never
// part of a catalog key. Returning from the callback keeps "$&" etc. literal.
export function workspaceFormat(language, hebrew, english, ...values) {
  if (language === "he") return hebrew;
  return workspaceText(language, hebrew, english).replace(/\{(\d+)\}/g, (_, index) => String(values[index]));
}

export function workspaceDictionary(language, hebrew, english) {
  if (language === "he") return hebrew;
  if (language === "en") return english;
  function translate(value) {
    if (typeof value === "string") return workspaceText(language, value, value);
    if (Array.isArray(value)) return value.map(translate);
    if (value && typeof value === "object") {
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, translate(item)]));
    }
    return value;
  }
  return translate(english);
}
