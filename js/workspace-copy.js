import { siteLocale } from "./site-locale.js";
let activeLanguage;
let messages;

// Load only the chosen workspace language. Identifiers, sent values and user
// content never pass through this display-copy lookup.
export async function loadWorkspaceCopy(language) {
  const locale = siteLocale(language);
  if (!locale || locale === "he" || locale === "en" || activeLanguage === locale) return;
  const response = await fetch(`/assets/i18n/workspace/${locale.toLowerCase()}.json?v=20261215productmenu1`);
  if (!response.ok) throw new Error(`Workspace copy could not load for ${locale} (HTTP ${response.status})`);
  const copy = await response.json();
  if (!copy || typeof copy !== "object" || Array.isArray(copy) || typeof copy["Interface language"] !== "string") {
    throw new Error(`Invalid workspace copy for ${locale}`);
  }
  messages = copy;
  activeLanguage = locale;
}

export function workspaceText(language, hebrew, english) {
  if (language === "he") return hebrew;
  if (language === "en" || typeof english !== "string" || !english) return english;
  return activeLanguage === language && Object.hasOwn(messages, english) ? messages[english] : english;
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
