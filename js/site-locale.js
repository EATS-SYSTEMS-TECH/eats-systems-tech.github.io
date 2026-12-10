import { RTL_LANGUAGES, SITE_LANGUAGES } from "./site-languages.js";

const codes = new Map(SITE_LANGUAGES.map(({ code }) => [code.toLowerCase(), code]));

export function siteLocale(value) {
  return typeof value === "string" ? codes.get(value.toLowerCase()) : undefined;
}

export const localeDirection = locale => RTL_LANGUAGES.has(locale) ? "rtl" : "ltr";
export function localePrefix(locale) {
  const code = siteLocale(locale);
  return code && code !== "en" ? `/${code.toLowerCase()}` : "";
}

export function localeQuery(locale) {
  const code = siteLocale(locale);
  return code && code !== "en" ? `?lang=${encodeURIComponent(code)}` : "";
}

export function withSiteLocale(url, locale) {
  const code = siteLocale(locale);
  if (!code || code === "en") url.searchParams.delete("lang");
  else url.searchParams.set("lang", code);
  return url;
}
