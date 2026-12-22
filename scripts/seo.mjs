// scripts/seo.mjs
// One source for every page's <head> metadata and structured data: title,
// description, robots, canonical, hreflang, Open Graph, Twitter and a single
// JSON-LD @graph. Every page carries the same Organization, WebSite and Brand
// nodes (fixed @ids), so search engines and AI answer engines see one entity
// behind all 40 languages and every page type.

export const SITE_ORIGIN = "https://wifigate.io";
export const ORGANIZATION_ID = `${SITE_ORIGIN}/#organization`;
export const WEBSITE_ID = `${SITE_ORIGIN}/#website`;
export const BRAND_ID = `${SITE_ORIGIN}/#brand`;
export const LOGO_URL = `${SITE_ORIGIN}/logo-1024.png`;
// Every shared link (WhatsApp, Facebook, X, ...) shows the WIFIGATE logo only.
export const SHARE_IMAGE = { url: `${SITE_ORIGIN}/assets/img/wifigate-logo-share.png`, width: 1200, height: 630, alt: "WIFIGATE" };
// Every way people write the brand; search and answer engines match them all
// to the same WIFIGATE entity.
export const BRAND_ALTERNATE_NAMES = ["WiFi Gate", "Wi-Fi Gate", "Wifigate", "WiFiGate"];

// The profiles /social-media/ links to; they identify the company (sameAs).
export const SOCIAL_PROFILES = [
  "https://www.facebook.com/WIFIGATE.io",
  "https://www.youtube.com/@WIFIGATE",
  "https://www.linkedin.com/company/wifigate/",
  "https://www.instagram.com/wifigate.io/",
  "https://www.tiktok.com/@wifigate.io",
  "https://www.threads.com/@wifigate.io",
  "https://x.com/wifigate_io",
];
export const SUPPORT_EMAIL = "support@wifigate.io";
export const WHATSAPP_URL = "https://wa.me/message/NZWNMX6V2XVHJ1";

// Open Graph wants language_TERRITORY.
const OG_LOCALES = {
  en: "en_US", he: "he_IL", es: "es_ES", fr: "fr_FR", de: "de_DE", nl: "nl_NL",
  it: "it_IT", pt: "pt_PT", "pt-BR": "pt_BR", pl: "pl_PL", no: "nb_NO", cs: "cs_CZ", ru: "ru_RU",
  uk: "uk_UA", tr: "tr_TR", ar: "ar_AR", hi: "hi_IN", bn: "bn_IN", mr: "mr_IN",
  te: "te_IN", "zh-Hans": "zh_CN", "zh-Hant": "zh_TW", ja: "ja_JP", ko: "ko_KR",
  da: "da_DK", sv: "sv_SE", hu: "hu_HU", el: "el_GR", ro: "ro_RO", hr: "hr_HR",
  fi: "fi_FI", bg: "bg_BG", sr: "sr_RS", sk: "sk_SK", sl: "sl_SI", id: "id_ID",
  th: "th_TH", vi: "vi_VN", ms: "ms_MY", fil: "fil_PH",
};

export function ogLocale(locale) {
  const value = OG_LOCALES[locale];
  if (!value) throw new Error(`No Open Graph locale for ${locale}`);
  return value;
}

// Google's hreflang takes an ISO 639-1 language code, optionally with a region.
// Filipino has no such code, so its pages are listed as "tl"; the URL (/fil/)
// and html lang stay "fil", the registered BCP 47 subtag, which browsers treat
// as the same language as "tl". Portuguese has two versions: /pt/ is listed as
// "pt-PT" (its URL and html lang stay "pt") and /pt-br/ as "pt-BR".
const HREFLANG_CODES = { fil: "tl", pt: "pt-PT" };

export function hreflangCode(locale) {
  return HREFLANG_CODES[locale] || locale;
}

export function organizationNode() {
  return {
    "@type": "Organization",
    "@id": ORGANIZATION_ID,
    name: "EATS SYSTEMS TECH",
    url: SITE_ORIGIN,
    logo: { "@type": "ImageObject", url: LOGO_URL, width: 1024, height: 1024 },
    email: SUPPORT_EMAIL,
    address: { "@type": "PostalAddress", addressCountry: "IL" },
    sameAs: SOCIAL_PROFILES,
    contactPoint: [
      {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: SUPPORT_EMAIL,
        url: WHATSAPP_URL,
        availableLanguage: ["English", "Hebrew"],
      },
    ],
    brand: { "@id": BRAND_ID },
  };
}

export function brandNode({ description, slogan }) {
  return {
    "@type": "Brand",
    "@id": BRAND_ID,
    name: "WIFIGATE",
    alternateName: BRAND_ALTERNATE_NAMES,
    url: SITE_ORIGIN,
    logo: LOGO_URL,
    ...(description ? { description } : {}),
    ...(slogan ? { slogan } : {}),
  };
}

export function websiteNode(locale) {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: "WIFIGATE",
    alternateName: BRAND_ALTERNATE_NAMES,
    url: `${SITE_ORIGIN}/`,
    inLanguage: locale,
    publisher: { "@id": ORGANIZATION_ID },
  };
}

// A WebPage node tied to the site, the publisher and the brand it is about.
// about: extra subjects beside the brand; mentions: other entities the page
// talks about; datePublished/dateModified: YYYY-MM-DD.
export function webPageNode({ type = "WebPage", url, title, description, locale, image, breadcrumbId, about = [], mentions = [], datePublished, dateModified }) {
  return {
    "@type": type,
    "@id": `${url}#webpage`,
    url,
    name: title,
    description,
    inLanguage: locale,
    isPartOf: { "@id": WEBSITE_ID },
    publisher: { "@id": ORGANIZATION_ID },
    about: about.length ? [{ "@id": BRAND_ID }, ...about] : { "@id": BRAND_ID },
    ...(mentions.length ? { mentions } : {}),
    ...(datePublished ? { datePublished } : {}),
    ...(dateModified ? { dateModified } : {}),
    ...(image ? { primaryImageOfPage: { "@type": "ImageObject", url: image.url } } : {}),
    ...(breadcrumbId ? { breadcrumb: { "@id": breadcrumbId } } : {}),
  };
}

export function breadcrumbNode(url, items) {
  return {
    "@type": "BreadcrumbList",
    "@id": `${url}#breadcrumb`,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function faqNode(url, locale, items) {
  return {
    "@type": "FAQPage",
    "@id": `${url}#faq`,
    inLanguage: locale,
    isPartOf: { "@id": `${url}#webpage` },
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}

function setMeta($, attribute, key, content) {
  $(`meta[${attribute}='${key}']`).remove();
  if (content === undefined || content === null || content === "") return;
  $("head").append(`\n  <meta ${attribute}="${key}" content="" />`);
  $(`meta[${attribute}='${key}']`).last().attr("content", content);
}

// Writes the whole head metadata of a page.
//   alternates: [{ hreflang, href, locale }] (empty for pages outside a language
//               cluster; x-default has no locale)
//   image:      { url, width?, height?, alt? }
//   graph:      page-specific JSON-LD nodes; Organization, WebSite and Brand
//               are always added.
export function setPageMeta($, {
  locale,
  url,
  title,
  description,
  robots = "index, follow",
  alternates = [],
  ogType = "website",
  image,
  brand = {},
  graph = [],
  published,
  modified,
}) {
  $("title").text(title);
  setMeta($, "name", "description", description);
  setMeta($, "name", "robots", robots);
  setMeta($, "name", "googlebot", robots);

  $("link[rel='canonical']").remove();
  $("link[rel='alternate'][hreflang]").remove();
  const links = [
    `<link rel="canonical" href="${url}" />`,
    ...alternates.map((alternate) => `<link rel="alternate" hreflang="${alternate.hreflang}" href="${alternate.href}" />`),
  ];
  $("head").append(`\n  ${links.join("\n  ")}`);

  // Open Graph / Twitter: one set, rebuilt from scratch on every page.
  $("meta[property^='og:'], meta[name^='og:'], meta[property^='twitter:'], meta[name^='twitter:']").remove();
  setMeta($, "property", "og:type", ogType);
  setMeta($, "property", "og:site_name", "WIFIGATE");
  setMeta($, "property", "og:locale", ogLocale(locale));
  for (const alternate of alternates) {
    if (!alternate.locale || alternate.locale === locale) continue;
    $("head").append(`\n  <meta property="og:locale:alternate" content="${ogLocale(alternate.locale)}" />`);
  }
  setMeta($, "property", "og:url", url);
  setMeta($, "property", "og:title", title);
  setMeta($, "property", "og:description", description);
  $("meta[property^='article:']").remove();
  if (published) setMeta($, "property", "article:published_time", published);
  if (modified) setMeta($, "property", "article:modified_time", modified);
  setMeta($, "property", "og:image", SHARE_IMAGE.url);
  setMeta($, "property", "og:image:type", "image/png");
  setMeta($, "property", "og:image:width", SHARE_IMAGE.width);
  setMeta($, "property", "og:image:height", SHARE_IMAGE.height);
  setMeta($, "property", "og:image:alt", SHARE_IMAGE.alt);
  setMeta($, "name", "twitter:card", "summary_large_image");
  setMeta($, "name", "twitter:title", title);
  setMeta($, "name", "twitter:description", description);
  setMeta($, "name", "twitter:image", SHARE_IMAGE.url);

  $("script[type='application/ld+json']").remove();
  const data = {
    "@context": "https://schema.org",
    "@graph": [organizationNode(), brandNode(brand), websiteNode(locale), ...graph],
  };
  $("head").append(`\n  <script type="application/ld+json">\n${JSON.stringify(data, null, 2)}\n  </script>`);
}
