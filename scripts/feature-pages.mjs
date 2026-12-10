// A page of its own for a "What is WIFIGATE?" feature card of the homepage.
// Each says a little more than its card, in plain words and without technical
// detail, under a line animation in the language of the WIFIGATE Host and
// WIFIGATE Manager heroes (no video). Every locale has its own copy; an
// unsupported or incomplete locale never falls back.
// Every card but Auto Open, which has its own older page, has one. The card's
// title is the page's label (scripts/homepage-copy/*.mjs,
// platform.features); the longer copies live in scripts/feature-page-copy/.

import NO_SIM_COPY from "./feature-page-copy/no-sim-no-router.mjs";
import STABILITY_COPY from "./feature-page-copy/stability.mjs";
import GUEST_COPY from "./feature-page-copy/quick-guest-invite.mjs";
import HISTORY_COPY from "./feature-page-copy/access-history.mjs";
import EVENTS_COPY from "./feature-page-copy/scheduled-events.mjs";
import RF_COPY from "./feature-page-copy/rf-remote-pairing.mjs";
import SECURITY_COPY from "./feature-page-copy/security-privacy.mjs";
import NO_FEES_COPY from "./feature-page-copy/no-subscription-fees.mjs";
import { featurePageFaq } from "./feature-page-faq.mjs";

// The feature pages: the homepage card each expands (its place in
// platform.features and its class), the hero scene, the drawings of its three
// points and its copy. The Auto Open card has its own, older page.
export const FEATURE_PAGES = Object.freeze([
  Object.freeze({ key: "no-sim-no-router", feature: 0, card: "no-sim-router", scene: "nosim", bodyClass: "feature-page", poster: "electric-gates-barrier",
    drawings: Object.freeze(["offline", "nobill", "nosignal"]), copy: NO_SIM_COPY, highlightNoteCount: 2 }),
  Object.freeze({ key: "stability", feature: 1, card: "stability", scene: "stability", bodyClass: "feature-page", poster: "electric-gates-barrier",
    drawings: Object.freeze(["remote", "gate", "failover"]), copy: STABILITY_COPY }),
  Object.freeze({ key: "quick-guest-invite", feature: 2, card: "quick-guest-invite", scene: "guest", bodyClass: "feature-page", poster: "electric-gates-barrier",
    drawings: Object.freeze(["invite", "clock", "phone"]), copy: GUEST_COPY }),
  Object.freeze({ key: "access-history", feature: 3, card: "history-30-day", scene: "history", bodyClass: "feature-page", poster: "electric-gates-barrier",
    drawings: Object.freeze(["history", "calendar", "roster"]), copy: HISTORY_COPY }),
  Object.freeze({ key: "scheduled-events", feature: 5, card: "events", scene: "events", bodyClass: "feature-page", poster: "electric-gates-barrier",
    drawings: Object.freeze(["calendar", "clock", "gate"]), copy: EVENTS_COPY }),
  Object.freeze({ key: "rf-remote-pairing", feature: 6, card: "rf-remote-learning", scene: "rf", bodyClass: "feature-page", poster: "electric-gates-barrier",
    drawings: Object.freeze(["phone", "remote", "arrival"]), copy: RF_COPY }),
  Object.freeze({ key: "security-privacy", feature: 7, card: "security-privacy", scene: "security", bodyClass: "feature-page", poster: "electric-gates-barrier",
    drawings: Object.freeze(["default", "private", "users"]), copy: SECURITY_COPY }),
  // The card's own starred note (business plans are the exception) follows as small print.
  Object.freeze({ key: "no-subscription-fees", feature: 8, card: "no-subscription-fees", scene: "nofees", bodyClass: "feature-page", poster: "electric-gates-barrier",
    drawings: Object.freeze(["once", "nobill", "users"]), copy: NO_FEES_COPY, note: "subscriptionNote" }),
]);
// Where the small arrow of each homepage feature card leads, by the card's class.
// A card that is not listed has no page yet: its arrow is shown, but it is not a link.
export const featureCardPages = autoOpenKey => Object.freeze({ "auto-open": autoOpenKey, ...Object.fromEntries(FEATURE_PAGES.map(page => [page.card, page.key])) });

const NONEMPTY = value => typeof value === "string" && value.trim().length > 0;

export function getFeaturePageContent(page, locale, homepageCopy) {
  if (typeof locale !== "string" || !Object.hasOwn(page.copy, locale)) throw new Error(`Missing ${page.key} page locale: ${locale}`);
  const local = page.copy[locale], feature = homepageCopy?.platform?.features?.[page.feature];
  if (!Array.isArray(local) || local.length !== 8 + (page.highlightNoteCount ?? 0) || !local.every(NONEMPTY)) throw new Error(`Incomplete ${page.key} page copy: ${locale}`);
  if (!NONEMPTY(feature?.title) || !NONEMPTY(feature?.text)) throw new Error(`Missing localized homepage feature for ${page.key}: ${locale}`);
  const [title, lead] = local;
  return {
    label: feature.title,
    eyebrow: feature.title,
    title,
    heroLead: lead,
    highlights: page.drawings.map((icon, index) => ({
      icon,
      title: local[2 + index * 2],
      text: local[3 + index * 2],
      ...(local[8 + index] ? { note: local[8 + index] } : {}),
    })),
    note: homepageCopy.platform[page.note] ?? "",
    benefits: [],
    faq: featurePageFaq(page.key, locale),
    seoTitle: `${feature.title} | WIFIGATE`,
    seoDescription: `${title} ${lead}`,
    imageAlt: lead,
  };
}

export function validateFeaturePageLocales(localeCodes, homepageCopies) {
  const problems = [];
  for (const page of FEATURE_PAGES) for (const locale of localeCodes) {
    try { getFeaturePageContent(page, locale, homepageCopies?.[locale]); }
    catch (error) { problems.push(error.message); }
  }
  return problems;
}
