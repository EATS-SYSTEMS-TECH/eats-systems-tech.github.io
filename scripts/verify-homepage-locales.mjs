import fs from "node:fs/promises";
import path from "node:path";
import * as cheerio from "cheerio";
import { isPageHidden } from "../js/hidden-pages.js";
import { shopHeaderCopy } from "./shop-pages.mjs";

const repoRoot = process.cwd();
const copyDirectory = path.join(repoRoot, "scripts", "homepage-copy");
const rtlLocales = new Set(["ar", "he"]);
const expectedSections = [
  "home",
  "advantages",
  "private-access",
  "where",
  "guest-invites-api",
  "tutorials",
  "one-tap-invite",
  "wifi-gate-faq",
  "why-wifigate",
  "contact",
];
const expectedTargets = [
  "how-it-works",
  "use-cases",
  "wifigate-for-business",
  "tutorial-videos",
  "get-in-touch",
];

const localeFiles = (await fs.readdir(copyDirectory))
  .filter((fileName) => fileName.endsWith(".mjs"))
  .sort();
const failures = [];

function report(locale, message) {
  failures.push(`${locale}: ${message}`);
}

function normalize(text) {
  return String(text || "").replace(/[\u200e\u200f]/g, "").replace(/\s+/g, " ").trim();
}

for (const localeFile of localeFiles) {
  const locale = localeFile.slice(0, -4);
  const normalizedLocale = locale.toLowerCase();
  const outputFile = locale === "en"
    ? path.join(repoRoot, "index.html")
    : path.join(repoRoot, normalizedLocale, "index.html");
  const source = await fs.readFile(outputFile, "utf8");
  const copy = (await import(`./homepage-copy/${localeFile}`)).default;
  const $ = cheerio.load(source, { decodeEntities: false });
  const expectedDir = rtlLocales.has(locale) ? "rtl" : "ltr";
  const homePath = locale === "en" ? "/" : `/${normalizedLocale}/`;

  if ($("html").attr("lang") !== locale) report(locale, "incorrect html lang");
  if ($("html").attr("dir") !== expectedDir) report(locale, "incorrect html direction");
  if (!$("body").hasClass("home-en")) report(locale, "missing redesigned body class");
  if ($("link[href*='home-en.css']").length !== 1) report(locale, "redesign stylesheet must appear once");
  // The URL alone sets the language: nothing redirects on a remembered choice.
  if ($("script[src*='locale-redirect.js']").length !== 0) report(locale, "no locale redirect script");
  if ($("script[src*='cookie-consent.js']").length !== 1) report(locale, "cookie consent script must appear once");
  if ($("script[src*='language-selector.js']").length !== 1) report(locale, "language selector script must appear once");

  const ids = $("[id]").map((_, element) => $(element).attr("id")).get();
  if (new Set(ids).size !== ids.length) report(locale, "contains duplicate IDs");
  expectedSections.forEach((id) => {
    if ($(`#${id}`).length !== 1) report(locale, `expected one #${id} section`);
  });
  expectedTargets.forEach((id) => {
    if ($(`#${id}`).length !== 1) report(locale, `expected one #${id} navigation target`);
  });

  const navTargets = $(".topbar-nav .nav__link")
    .map((_, element) => $(element).attr("href"))
    .get();
  const expectedNavTargets = [
    ...expectedTargets.slice(0, 4).map((id) => `${homePath}#${id}`),
    `${homePath}shop/`,
    `${homePath}#${expectedTargets[4]}`,
  ];
  if (JSON.stringify(navTargets) !== JSON.stringify(expectedNavTargets)) {
    report(locale, `unexpected navigation targets: ${JSON.stringify(navTargets)}`);
  }

  const navLabels = $(".topbar-nav .nav__link").map((_, element) => normalize($(element).text())).get();
  const expectedNavLabels = [
    copy.navigation.platform,
    copy.navigation.solutions,
    copy.navigation.automation,
    copy.navigation.productGuide,
    locale === "he" ? "חנות" : locale === "en" ? "Shop" : shopHeaderCopy(locale)?.shop,
    copy.navigation.contact,
  ].map(normalize);
  if (JSON.stringify(navLabels) !== JSON.stringify(expectedNavLabels)) report(locale, "navigation copy mismatch");

  if ($("#language-dropdown .language-selector__option").length !== localeFiles.length) {
    report(locale, "language selector does not include every locale");
  }
  if ($("link[rel='alternate']").length !== localeFiles.length + 1) {
    report(locale, "hreflang cluster is incomplete");
  }
  if (isPageHidden("wifigate-host")) {
    if ($(".guest-invites__cta").length || $(`a[href="${homePath}wifigate-host/"]`).length) {
      report(locale, "links to the hidden WIFIGATE Host page");
    }
    if ($(".business-plan--host").length || /WIFIGATE Host/.test($("#main-content").text())) {
      report(locale, "shows the hidden WIFIGATE Host plan");
    }
  } else if ($(".guest-invites__cta").attr("href") !== `${homePath}wifigate-host/`) {
    report(locale, "Host CTA is not locale-aware");
  }

  const autoOpenMedia = $(".feature-card--auto-open .feature-card__media");
  if (autoOpenMedia.length !== 1 ||
      !autoOpenMedia.find("img.feature-card__image").attr("src")?.includes("auto_open.svg") ||
      autoOpenMedia.find("video, picture, .scene-video-controls").length !== 0 ||
      autoOpenMedia.is("[data-scene-video]")) {
    report(locale, "Auto Open card must retain its original icon");
  }

  if (copy.hero.statement) {
    const renderedTitle = $("#hero-title").clone();
    renderedTitle.find("br").replaceWith(" ");
    if (normalize(renderedTitle.text()) !== normalize(copy.hero.titleLines.join(" "))) {
      report(locale, "hero headline copy mismatch");
    }
    if (normalize($("#hero-subtitle").text()) !== normalize(copy.hero.statement)) {
      report(locale, "hero statement copy mismatch");
    }
    if (!$(".hero").hasClass("hero--statement") || $(".hero__proof").length || $("#hero-subtitle").length !== 1) {
      report(locale, "hero statement structure mismatch");
    }
  } else {
    const heroSubtitle = $("#hero-subtitle");
    const heroSubtitleLines = (heroSubtitle.html() || "")
      .split(/<br\s*\/?>/iu)
      .map((line) => normalize(cheerio.load(line, null, false).text()));
    if (heroSubtitle.find("br").length !== 1 || heroSubtitleLines.length !== 2 || heroSubtitleLines.some((line) => !line)) {
      report(locale, "hero subtitle must contain exactly two non-empty lines");
    }
    const compactHeroSubtitle = (value) => normalize(value).replace(/\s+/gu, "");
    if (compactHeroSubtitle(heroSubtitleLines.join("")) !== compactHeroSubtitle(copy.hero.subtitle)) {
      report(locale, "hero subtitle copy mismatch");
    }
  }

  const visibleFaq = $("#wifi-gate-faq .seo-faq__item")
    .map((_, element) => ({
      question: normalize($(element).find("summary").text()),
      // An answer may end in a starred note; together, without the mark, they are the answer in the copy.
      // Scripts that put no space between sentences join them directly, as the copy does.
      answer: normalize($(element).find(".seo-faq__answer p").map((_, part) => $(part).text().replace(/^[*※]\s*/u, "")).get().join(/[。！？]$/u.test(normalize($(element).find(".seo-faq__answer p").first().text())) ? "" : " ")),
    }))
    .get();
  const expectedFaq = copy.faq.items.map((item) => ({
    question: normalize(item.question),
    answer: normalize(item.answer),
  }));
  if (JSON.stringify(visibleFaq) !== JSON.stringify(expectedFaq)) report(locale, "visible FAQ copy mismatch");

  const structuredData = $("script[type='application/ld+json']")
    .map((_, element) => {
      try {
        return JSON.parse($(element).text());
      } catch {
        report(locale, "invalid JSON-LD");
        return null;
      }
    })
    .get()
    .filter(Boolean)
    .flatMap((entry) => entry["@graph"] || [entry]);
  const faqSchema = structuredData.find((entry) => entry["@type"] === "FAQPage");
  const structuredFaq = (faqSchema?.mainEntity || []).map((item) => ({
    question: normalize(item.name),
    answer: normalize(item.acceptedAnswer?.text),
  }));
  if (JSON.stringify(visibleFaq) !== JSON.stringify(structuredFaq)) report(locale, "FAQ/schema mismatch");
  if (faqSchema?.inLanguage !== locale) report(locale, "FAQ schema language mismatch");

  if (/undefined|\[object Object\]|\uFFFD|(?:Ã.|Â.|â€)/u.test(source)) {
    report(locale, "contains unresolved or corrupted text");
  }
}

if (failures.length) {
  console.error(`FAILED: ${failures.length} localized homepage problems found`);
  failures.forEach((failure) => console.error(`  - ${failure}`));
  process.exit(1);
}

console.log(`Localized homepage redesign verified: ${localeFiles.length} locales`);
