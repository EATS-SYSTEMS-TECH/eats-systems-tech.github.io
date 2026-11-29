// Presentation-only adapters consume existing product/locale data. Building
// nodes and assigning text keeps copy separate from markup and access logic.
// The WIFIGATE Host and WIFIGATE Manager pages share one layout; each product
// supplies its own plans, audience and icons.
import { AUDIENCE_ART, AUDIENCE_ART_SIZE, audienceArtPath } from "./audience-art.mjs";
import { planArt } from "./plan-art.mjs";
import { sceneAssetUrl } from "./scene-media.mjs";

export const HOST_PAGE_KEY = "wifigate-host";
export const MANAGER_PAGE_KEY = "wifigate-manager";
const marketingKey = "guestInvites.marketing";
const sectionNames = ["wa-audience", "wa-pricing", "wa-shop"];
// Step illustrations and the wave that carries them (assets/img/subscription-flow/).
const flowArt = "assets/img/subscription-flow/";
// Version of the audience drawings (assets/img/audience/); change it with them.
export const AUDIENCE_ART_VERSION = "20261112b";

// Plans describe the documented offer in USD, never a billing action.
// Host: WIFIGATE_HOST.html, Pricing. Manager: WIFIGATE_MANAGER.html, Price.
// A plan without a fixed name or price suffix takes them from its copy.
// `crest` names the drawing that stands on the card's top edge (scripts/plan-art.mjs):
// centred on the Host plans, which show one plant at three ages and carry no badge;
// at the start edge on the Manager cards, where the worked example has its label.
const PRODUCTS = {
  host: {
    label: "WIFIGATE Host", featured: "growth", badge: null, crestAt: "center",
    offers: [
      { key: "start", crest: "sprout", name: "START", amount: "$6", per: "/ system / month", description: "For a guesthouse, a vacation rental or a small business starting to host without keys.", range: "For 1–14 active systems",
        features: ["An automatic access link for every booking, from your booking system", "Up to 14 active systems", "A booking calendar per system", "Google or Apple sign-in and two-step verification for admins"] },
      { key: "growth", crest: "sapling", name: "GROWTH", amount: "$5", per: "/ system / month", description: "For hotels and management companies running many systems from one place.", range: "For 15–49 active systems",
        features: ["Everything in START", "Up to 49 active systems", "Several booking-system connections, with routing rules", "Team roles and priority support"] },
      { key: "scale", crest: "tree", name: "SCALE", amount: "$4", per: "/ system / month", description: "For hotel groups, large portfolios and enterprise rollouts.", range: "For 50+ active systems",
        features: ["Everything in GROWTH", "50+ active systems", "A test environment, custom roles and an extended activity log", "Enterprise rollout support"] },
    ],
    audience: [["hotels", "Hotels"], ["rentals", "Airbnb & short-term rentals"], ["guesthouses", "Guesthouses"], ["parking", "Rental parking & garages"]],
    highlights: ["calendar", "invite", "phone"],
    benefits: ["key-off", "calendar-clock", "shield-check", "door-open", "building", "layers"],
    art: "host",
    // The customer types shown on the page: the homepage's localized list, which ends with "And more…".
    audienceList: "automation.audiences",
    imageAlt: "automation.imageAlt",
  },
  manager: {
    label: "WIFIGATE Manager", featured: "systems", badge: "One simple price", crestAt: "start",
    offers: [
      { key: "systems", crest: "systems", name: "Systems", amount: "$1.90", per: "/ system / month", translated: true, description: "Every active system on your dashboard, wherever it is.", range: "Gate, Dual Control or roller shutter",
        features: ["Each system counts once, even in several groups", "Groups are free: only their systems count", "Monthly minimum: $1.90, even with no linked system", "A system added mid-month is charged by days"] },
      { key: "organizations", crest: "organizations", name: "Organizations", amount: "$1", per: "/ extra organization / month", translated: true, description: "Run separate buildings, clients or companies under one account.", range: "First 3 organizations free",
        features: ["3 free organizations in every account", "$1 per month for each additional organization", "Organization admins do not pay", "One account, one monthly invoice"] },
      { key: "example", name: "Example", amount: "$21", per: "/ month", translated: true, sticker: true, description: "10 systems × $1.90, plus 2 extra organizations × $1.", range: "10 systems · 5 organizations",
        features: ["1 gate: $1.90 / month", "A group of 2 gates and 1 Dual Control: $5.70", "1 roller shutter: $1.90 / month", "Monthly estimate before tax"] },
    ],
    audience: [["residential", "Residential buildings"], ["offices", "Offices"], ["sports", "Sports facilities"], ["parking", "Parking facilities"]],
    highlights: ["gate", "roster", "phone"],
    benefits: ["building", "users", "history", "layers", "smartphone", "gate"],
    art: "manager",
    audienceList: "automation.manager.audiences",
    imageAlt: "automation.manager.imageAlt",
  },
};
// Eight questions per page, each with its own answer in the page copy.
const questionCount = 8;
// A step may mark the words that link to the sign-in page as [[words]]; everywhere else they read as plain text.
const linkMarker = /\[\[(.+?)\]\]/;
const unmarked = text => text.replace(/\[\[(.+?)\]\]/g, "$1");
const productOf = name => {
  if (!PRODUCTS[name]) throw new Error(`Unknown subscription page: ${name}`);
  return PRODUCTS[name];
};

// Text is always assigned with .text(); only constructed nodes enter .append().
function node($, tag, attributes = {}, contents = []) {
  const result = $(`<${tag}>`).attr(attributes);
  return typeof contents === "string" ? result.text(contents) : result.append(...contents);
}
function translated($, tag, className, key, text) {
  return node($, tag, { class: className, "data-i18n": key }, text);
}
function outline($, shapes, extra = {}) {
  return node($, "svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
    "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round", ...extra },
  shapes.map(([tag, attributes]) => node($, tag, attributes)));
}

// Construct one plan with the fixed translation schema; one plan per product is featured.
// A plan marked `sticker` (a worked example, not an offer) shows its name as a label stuck over the card's top edge.
function offerCard($, { key, name, amount, per, translated: named, description, range, features, sticker = false, crest = "" }, product, pricingCopy) {
  const prefix = `${marketingKey}.pricing`;
  const featured = key === product.featured;
  const parts = [];
  if (crest) {
    const art = planArt(crest);
    parts.push(node($, "svg", { class: "wa-plan__crest", viewBox: `0 0 ${art.width} ${art.height}`, width: String(art.width), height: String(art.height), fill: "none", stroke: "currentColor",
      "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false" }, art.shapes.map(([tag, attributes]) => node($, tag, attributes))));
  }
  if (featured && product.badge) parts.push(translated($, "span", "wa-plan__badge", `${prefix}.badge`, product.badge));
  const nameClass = sticker ? "wa-plan__name wa-plan__name--sticker" : "wa-plan__name";
  parts.push(named ? translated($, "h3", nameClass, `${prefix}.${key}Name`, name) : node($, "h3", { class: nameClass }, name));
  const price = node($, "div", { class: "wa-plan__price" }, [node($, "span", { class: "wa-plan__amount", dir: "ltr" }, amount),
    translated($, "span", "wa-plan__per", named ? `${prefix}.${key}Per` : `${prefix}.per`, per)]);
  // A locale may set a plan's Range or Desc to null to drop that line, as with features.
  parts.push(price);
  if (pricingCopy?.[`${key}Range`] !== null) parts.push(translated($, "p", "wa-plan__range", `${prefix}.${key}Range`, range));
  if (pricingCopy?.[`${key}Desc`] !== null) parts.push(translated($, "p", "wa-plan__desc", `${prefix}.${key}Desc`, description));
  const featureRows = features.flatMap((text, index) => {
    const slot = `${key}F${index + 1}`;
    if (pricingCopy?.[slot] === null) return [];
    return node($, "li", { class: "wa-plan__feature" }, [
      outline($, [["path", { d: "m5 12 5 5L20 7" }]], { width: "16", height: "16", "stroke-width": "2.5", "aria-hidden": "true" }),
      node($, "span", { "data-i18n": `${prefix}.${slot}` }, text),
    ]);
  });
  parts.push(node($, "ul", { class: "wa-plan__features" }, featureRows));
  // An optional small-print line under the features, marked with an asterisk in the copy.
  const footnote = pricingCopy?.[`${key}Footnote`];
  if (typeof footnote === "string" && footnote.trim()) {
    parts.push(node($, "p", { class: "wa-plan__footnote", "data-i18n": `${prefix}.${key}Footnote` }, footnote));
  }
  parts.push(node($, "div", { class: "wa-plan__cta" }, [node($, "a", {
    class: `btn btn--${featured ? "primary" : "ghost"}`, href: "../index.html#contact", "data-i18n": `${prefix}.planCta`,
  }, "Talk to us")]));
  const crestClass = crest ? ` wa-plan--crest wa-plan--crest-${product.crestAt} wa-plan--crest-${crest}` : "";
  return node($, "article", { class: `wa-plan${featured ? " wa-plan--featured" : ""}${sticker ? " wa-plan--sticker" : ""}${crestClass}` }, parts);
}

// All constructors complete before replacing the existing grid's children.
export function installHostPricingShells($, productName = "host") {
  const product = productOf(productName);
  const grid = $("section.wa-pricing .wa-pricing__grid");
  if (grid.length !== 1) throw new Error("Host pricing requires one plan grid");
  const cards = product.offers.map(offer => offerCard($, offer, product));
  grid.empty().addClass("wa-pricing__grid--crest").append(...cards);
}

// Validate the entire destination before touching any list; missing/ambiguous
// sections cannot leave a partly updated public fragment.
export function installHostDetailShells($, productName = "host", pricingCopy) {
  const product = productOf(productName);
  const [audience, pricing] = ["section.wa-audience .wa-audience__row", "section.wa-pricing .wa-pricing__grid"].map(selector => $(selector));
  if ([audience, pricing].some(selection => selection.length !== 1)) {
    throw new Error("Host details require one audience row and plan grid");
  }
  const chips = [translated($, "span", "wa-audience__label", `${marketingKey}.audience.label`, "Built for:"),
    ...product.audience.map(([key, text]) => translated($, "span", "wa-chip", `${marketingKey}.audience.${key}`, text))];
  // A locale may set a plan's Name to null to leave that plan out (the Hebrew Manager
  // page shows its worked example in the hierarchy section instead).
  const plans = product.offers.filter(offer => pricingCopy?.[`${offer.key}Name`] !== null)
    .map(offer => offerCard($, offer, product, pricingCopy));
  audience.empty().append(...chips);
  pricing.empty().addClass("wa-pricing__grid--crest").toggleClass("wa-pricing__grid--pair", plans.length === 2).append(...plans);
}

// Line icons drawn for the hierarchy section, in the site's 24px outline style.
const HIERARCHY_ICONS = {
  account: [["path", { d: "M3 21h18" }], ["path", { d: "M5 21V8l6-4v17" }], ["path", { d: "M11 21V10h8v11" }], ["path", { d: "M8 10v.01M8 14v.01M8 18v.01M15 14h0M15 17h0" }]],
  building: [["path", { d: "M4 21h16" }], ["path", { d: "M6 21V4h12v17" }], ["path", { d: "M9.5 8h1M13.5 8h1M9.5 12h1M13.5 12h1" }], ["path", { d: "M10.5 21v-4h3v4" }]],
  barrier: [["path", { d: "M2.5 21h7" }], ["rect", { x: "4.5", y: "9", width: "3", height: "12", rx: "1" }], ["rect", { x: "7.5", y: "8", width: "14", height: "4", rx: "1.2" }], ["path", { d: "M11 8l2.5 4M16 8l2.5 4" }]],
  admin: [["circle", { cx: "12", cy: "8", r: "3.5" }], ["path", { d: "M5 20c0-3.6 3.1-5.5 7-5.5s7 1.9 7 5.5" }]],
  lock: [["rect", { x: "5", y: "11", width: "14", height: "9", rx: "2" }], ["path", { d: "M8.5 11V8a3.5 3.5 0 0 1 7 0v3" }]],
};
const hierarchyIcon = ($, name, className) => outline($, HIERARCHY_ICONS[name], { class: className, width: "24", height: "24", "stroke-width": "1.6", "aria-hidden": "true" });

// Worked example: one account, its organizations with their own admins, and the
// systems that belong to no organization. Locales without this copy keep the
// example plan card instead. Systems are "b" (building entrance) or "g" (parking barrier).
export function installManagerHierarchy($, copy) {
  if (!copy) return;
  const text = path => localized(copy, path, `hierarchy.${path}`, "WIFIGATE Manager");
  const pricing = $(".host-marketing-pricing");
  if (pricing.length !== 1) throw new Error("The Manager hierarchy belongs under the price list");
  const id = "wa-hierarchy-title";
  // A line break in the copy ("\n") starts a new line of the lead.
  const lead = () => node($, "p", { class: "wa-lead" }, text("subtitle").split("\n")
    .map(line => node($, "span", { class: "wa-lead__line" }, line.trim())));
  // Without a title the eyebrow itself is the section heading, set larger.
  const head = node($, "div", { class: "wa-head wa-head--center" }, copy.title ? [
    node($, "span", { class: "wa-eyebrow" }, text("eyebrow")),
    node($, "h2", { class: "wa-h2", id }, text("title")),
    lead(),
  ] : [
    node($, "h2", { class: "wa-eyebrow wa-eyebrow--heading", id }, text("eyebrow")),
    lead(),
  ]);
  const root = node($, "div", { class: "wa-tree__root" }, [
    hierarchyIcon($, "account", "wa-tree__root-icon"),
    node($, "strong", {}, text("account.name")),
    ...(copy.account?.product ? [node($, "span", { class: "wa-tree__product", dir: "ltr", translate: "no" }, text("account.product"))] : []),
    node($, "span", {}, text("account.count")),
  ]);
  const branches = copy.branches.map((branch, index) => {
    const label = path => localized(branch, path, `hierarchy.branches.${index}.${path}`, "WIFIGATE Manager");
    const org = branch.kind === "organization";
    const headParts = [node($, "strong", { class: "wa-tree__name" }, label("name")), node($, "span", { class: "wa-tree__tag" }, label("tag"))];
    if (org) headParts.push(node($, "span", { class: "wa-tree__admins" }, [hierarchyIcon($, "admin", "wa-tree__mini"), node($, "span", {}, label("admins"))]));
    const systems = [...branch.systems].map(kind => node($, "li", { class: `wa-tree__system wa-tree__system--${kind === "g" ? "barrier" : "building"}` }, [
      hierarchyIcon($, kind === "g" ? "barrier" : "building", "wa-tree__system-icon"),
      node($, "span", { class: "wa-tree__sr" }, text(kind === "g" ? "legend.barrier" : "legend.building")),
    ]));
    const foot = [node($, "span", { class: "wa-tree__count" }, label("count"))];
    // The scope line is optional: the Hebrew copy keeps it only for systems without an organization.
    if (branch.scope && org) foot.unshift(node($, "span", { class: "wa-tree__scope" }, [hierarchyIcon($, "lock", "wa-tree__mini"), node($, "span", {}, label("scope"))]));
    else if (branch.scope) foot.unshift(node($, "span", { class: "wa-tree__scope" }, label("scope")));
    return node($, "li", { class: `wa-tree__branch wa-tree__branch--${org ? `org wa-tree__branch--org-${index + 1}` : "none"}` }, [
      node($, "div", { class: "wa-tree__head" }, headParts),
      node($, "ul", { class: "wa-tree__systems" }, systems),
      node($, "div", { class: "wa-tree__foot" }, foot),
    ]);
  });
  const legend = node($, "ul", { class: "wa-tree__legend" }, ["building", "barrier"].map(kind =>
    node($, "li", {}, [hierarchyIcon($, kind, "wa-tree__mini"), node($, "span", {}, text(`legend.${kind}`))])));
  const tree = node($, "div", { class: "wa-tree" }, [root, node($, "ol", { class: "wa-tree__branches" }, branches)]);
  const section = node($, "section", { class: "section wa-hierarchy", "aria-labelledby": id }, [
    node($, "div", { class: "container" }, [head, tree, legend, ...(copy.total ? [node($, "p", { class: "wa-tree__total" }, text("total"))] : [])]),
  ]);
  pricing.after(node($, "div", { class: "wa-page host-marketing-hierarchy" }, [hierarchyDivider($), section]));
}

// Manager price calculator, placed right before the questions. The markup is
// complete with the default values; js/manager-calculator.js updates it as the
// sliders move. Prices follow the plan cards: $1.90 per system with a $1.90
// monthly minimum, three free organizations, then $1 per organization.
export const CALCULATOR_DEFAULTS = { systems: 17, organizations: 2, maxSystems: 200, maxOrganizations: 30 };
export function managerMonthlyPrice(systems, organizations) {
  const systemCents = Math.max(190, systems * 190), organizationCents = Math.max(0, organizations - 3) * 100;
  return { systemCents, organizationCents, totalCents: systemCents + organizationCents };
}
const usd = cents => `$${(cents / 100).toFixed(2)}`;
export function installManagerCalculator($, copy, { contactHref, assetPrefix = "" }) {
  if (!copy) return false;
  const text = path => localized(copy, path, `calculator.${path}`, "WIFIGATE Manager");
  const questions = $("#niche-faq");
  if (questions.length !== 1) throw new Error("The Manager calculator belongs before the questions");
  const { systems, organizations, maxSystems, maxOrganizations } = CALCULATOR_DEFAULTS;
  const price = managerMonthlyPrice(systems, organizations);
  const id = "wa-calc-title";
  const slider = (key, value, max) => node($, "div", { class: "wa-calc__field" }, [
    node($, "label", { class: "wa-calc__label", for: `wa-calc-${key}` }, [
      node($, "span", {}, text(key)),
      node($, "output", { class: "wa-calc__value", for: `wa-calc-${key}`, "data-calc-output": key }, String(value)),
    ]),
    node($, "input", { class: "wa-calc__range", id: `wa-calc-${key}`, type: "range", min: "0", max: String(max), step: "1", value: String(value), "data-calc-input": key }),
  ]);
  const head = node($, "div", { class: "wa-head wa-head--center" }, [
    node($, "h2", { class: "wa-eyebrow wa-eyebrow--heading", id }, text("heading")),
    node($, "p", { class: "wa-lead" }, text("lead")),
  ]);
  const controls = node($, "div", { class: "wa-calc__controls" }, [
    slider("systems", systems, maxSystems),
    slider("organizations", organizations, maxOrganizations),
    node($, "p", { class: "wa-calc__note" }, text("organizationsNote")),
  ]);
  const total = node($, "div", { class: "wa-calc__total", "aria-live": "polite" }, [
    node($, "span", { class: "wa-calc__per" }, text("per")),
    node($, "strong", { class: "wa-calc__amount", dir: "ltr", "data-calc-total": "" }, usd(price.totalCents)),
    node($, "span", { class: "wa-calc__line", "data-calc-systems": "" }, text("systemsLine").replace("{n}", String(systems))),
    node($, "span", { class: "wa-calc__line", "data-calc-organizations": "" }, text("freeOrganizations")),
    node($, "a", { class: "btn btn--primary wa-calc__cta", href: contactHref }, text("cta")),
  ]);
  const card = node($, "div", { class: "wa-calc__card", "data-manager-calculator": "",
    "data-systems-line": text("systemsLine"), "data-minimum-line": text("minimumLine"),
    "data-free-organizations": text("freeOrganizations"), "data-paid-organizations": text("paidOrganizations") }, [controls, total]);
  const section = node($, "section", { class: "section wa-calc", "aria-labelledby": id }, [node($, "div", { class: "container" }, [head, card])]);
  questions.before(node($, "div", { class: "wa-page host-marketing-calculator" }, [section]));
  $("head").append(node($, "script", { type: "module", src: `${assetPrefix}js/manager-calculator.js?v=20261129a` }));
  return true;
}

// Between the prices and the example: two waves in the hero's drawing language
// meet at a ringed node, and a dashed line runs down from it to the example.
function hierarchyDivider($) {
  const wave = (d, extra = {}) => node($, "path", { d, ...extra });
  const dashed = { "stroke-width": "1.3", "stroke-dasharray": "5 7", opacity: "0.7" };
  return node($, "div", { class: "wa-divider", "aria-hidden": "true" }, [
    node($, "svg", { class: "wa-divider__art", viewBox: "0 0 1160 120", width: "1160", height: "120", fill: "none", stroke: "currentColor",
      "stroke-linecap": "round", focusable: "false", preserveAspectRatio: "xMidYMid meet" }, [
      wave("M60 70C200 70 260 30 400 40S520 55 560 55", { "stroke-width": "2" }),
      wave("M1100 70C960 70 900 30 760 40S640 55 600 55", { "stroke-width": "2" }),
      wave("M60 86C200 86 260 46 400 56S520 72 556 72", dashed),
      wave("M1100 86C960 86 900 46 760 56S640 72 604 72", dashed),
      node($, "circle", { class: "wa-divider__ring", cx: "580", cy: "55", r: "16", "stroke-width": "1.5" }),
      node($, "circle", { cx: "580", cy: "55", r: "5", fill: "currentColor", stroke: "none" }),
      wave("M580 71v46", { "stroke-width": "1.5", "stroke-dasharray": "4 5" }),
    ]),
  ]);
}

// Read a path without accepting blank/nontext fallback data. Each returned
// record/array is new; locale inputs remain owned by their source modules.
function localized(source, path, diagnostic = path, label = "WIFIGATE Host") {
  const value = path.split(".").reduce((value, key) => value?.[key], source);
  if (typeof value !== "string" || !value.trim()) throw new Error(`Missing localized ${label} copy: ${diagnostic}`);
  return value;
}
// The audience list is never closed: it needs at least one customer type and the open ending.
function localizedList(source, path, label) {
  const value = path.split(".").reduce((value, key) => value?.[key], source);
  if (!Array.isArray(value) || value.length < 2 || value.some(item => typeof item !== "string" || !item.trim())) throw new Error(`Missing localized ${label} copy: homepage.${path}`);
  return [...value];
}
// Every page has at least the shared eight questions; a locale's copy may add
// further numbered ones (q9, q10...), which are shown in order.
function faqCount(hostCopy) {
  let count = questionCount;
  while (hostCopy?.marketing?.faq?.[`q${count + 1}`] !== undefined) count++;
  return count;
}
export function getHostPageContent(hostCopy, homepageCopy, productName = "host") {
  const product = productOf(productName);
  const read = path => localized(hostCopy, path, path, product.label);
  const ordered = (icons, group, marker) => icons.map((icon, index) => ({ icon,
    title: read(`marketing.${group}.${marker}${index + 1}t`), text: read(`marketing.${group}.${marker}${index + 1}x`),
  }));
  return { label: product.label, eyebrow: read("marketing.hero.eyebrow"), title: read("marketing.hero.title"),
    heroLead: read("marketing.hero.lead"), imageAlt: localized(homepageCopy, product.imageAlt, `homepage.${product.imageAlt}`, product.label),
    audiences: localizedList(homepageCopy, product.audienceList, product.label),
    highlights: ordered(product.highlights, "steps", "s"), benefitsTitle: read("marketing.benefits.title"),
    benefits: ordered(product.benefits, "benefits", "b"),
    stepsHeading: { eyebrow: read("marketing.steps.eyebrow"), title: read("marketing.steps.title"), subtitle: read("marketing.steps.subtitle") },
    benefitsEyebrow: read("marketing.benefits.eyebrow"),
    // An answer written on several lines is shown as a bullet list.
    faq: Array.from({ length: faqCount(hostCopy) }, (_, index) => {
      const answer = unmarked(read(`marketing.faq.a${index + 1}`));
      // One line break makes a bullet list; a blank line ("\n\n") only starts a new paragraph.
      if (answer.includes("\n\n")) return { question: read(`marketing.faq.q${index + 1}`), answer: answer.split(/\n\n+/).join("\n") };
      return { question: read(`marketing.faq.q${index + 1}`), answer, ...(answer.includes("\n") ? { list: true } : {}) };
    }),
    seoTitle: read("metaTitle"), seoDescription: read("metaDescription") };
}

// The three steps ride one wave: an illustration above each numbered point,
// the copy below. Step 1 sits at the inline start, so the wave follows the
// page direction (the document's, unless one is given). The first question
// starts open. A step's [[words]] link to the sign-in page when its path is
// given. Everything is validated before the shared sections change.
export function installSubscriptionFlow($, { content, productName = "host", assetPrefix = "", loginHref, direction = $("html").attr("dir") === "rtl" ? "rtl" : "ltr" }) {
  const product = productOf(productName);
  if (loginHref !== undefined && (typeof loginHref !== "string" || !loginHref.trim())) throw new Error("The step flow sign-in link must be a path");
  const section = $("#niche-highlights"), list = $("#niche-highlights-list"), benefitsHeader = $("#niche-benefits .niche-section__header");
  if (section.length !== 1 || list.length !== 1 || benefitsHeader.length !== 1) throw new Error("The step flow requires one highlights section, one list and one benefits header");
  if (!["ltr", "rtl"].includes(direction)) throw new Error(`Unknown step flow direction: ${direction}`);
  const steps = content?.highlights, heading = content?.stepsHeading;
  if (!Array.isArray(steps) || steps.length !== 3 || steps.some(step => !step?.title || !step?.text)) throw new Error("The step flow requires three complete steps");
  if (!heading?.eyebrow || !heading?.title || !heading?.subtitle || !content.benefitsEyebrow) throw new Error("The step flow requires its localized headings");
  const picture = (file, className, width, height) => node($, "img", { class: className, src: `${assetPrefix}${flowArt}${file}`, alt: "",
    width: String(width), height: String(height), loading: "lazy", decoding: "async" });
  const description = text => {
    const match = linkMarker.exec(text);
    if (!match || !loginHref) return node($, "p", { class: "wa-flow__desc" }, unmarked(text));
    return node($, "p", { class: "wa-flow__desc" }, [node($, "span", {}, text.slice(0, match.index)),
      node($, "a", { class: "wa-flow__link", href: loginHref }, match[1]), node($, "span", {}, unmarked(text.slice(match.index + match[0].length)))]);
  };
  const items = steps.map((step, index) => node($, "li", { class: "wa-flow__step" }, [
    picture(`${product.art}-${index + 1}.svg`, "wa-flow__art", 320, 220),
    node($, "div", { class: "wa-flow__text" }, [node($, "h3", { class: "wa-flow__title" }, step.title), description(step.text)]),
  ]));
  const head = node($, "div", { class: "wa-head wa-head--center" }, [node($, "span", { class: "wa-eyebrow" }, heading.eyebrow),
    node($, "h2", { class: "wa-h2", id: "wa-flow-title" }, heading.title), node($, "p", { class: "wa-lead" }, heading.subtitle)]);
  const track = node($, "div", { class: "wa-flow__track" }, [picture(`wave-${direction}.svg`, "wa-flow__wave", 1160, 200),
    node($, "ol", { class: "wa-flow__list", id: "niche-highlights-list" }, items)]);
  section.removeAttr("hidden").removeClass("niche-highlights--flow").addClass("wa-page wa-flow").attr("aria-labelledby", "wa-flow-title");
  $("link[href*='css/niche-flow.css']").remove();
  section.children(".container").first().empty().append(head, track);
  benefitsHeader.prepend(node($, "span", { class: "wa-eyebrow" }, content.benefitsEyebrow));
  $("#niche-faq-list details").first().attr("open", "");
}

// The audience row lists the localized customer types and always ends open:
// the last entry ("And more…") is dashed, so the list never reads as closed.
// Every entry is a card: its drawing in the language of the hero animation
// (scripts/audience-art.mjs, decorative) above its name.
export function installAudienceList($, { items, productName = "host", assetPrefix = "" }) {
  const row = $(".host-marketing-details section.wa-audience .wa-audience__row");
  if (row.length !== 1 || row.children(".wa-audience__label").length !== 1) throw new Error("The audience list requires one audience row with its label");
  if (!Array.isArray(items) || items.length < 2 || items.some(item => typeof item !== "string" || !item.trim())) throw new Error("The audience list requires localized entries and an open ending");
  const art = AUDIENCE_ART[productName];
  if (!art || art.length !== items.length) throw new Error(`The audience list requires one drawing per entry: ${productName}`);
  const list = node($, "ul", { class: "wa-audience__list", "data-count": String(items.length) }, items.map((text, index) =>
    node($, "li", { class: `wa-chip${index === items.length - 1 ? " wa-chip--more" : ""}` }, [
      node($, "img", { class: "wa-chip__art", src: `${assetPrefix}${audienceArtPath(art[index])}?v=${AUDIENCE_ART_VERSION}`, alt: "",
        width: String(AUDIENCE_ART_SIZE.width), height: String(AUDIENCE_ART_SIZE.height), loading: "lazy", decoding: "async" }),
      node($, "span", { class: "wa-chip__text" }, text),
    ])));
  row.children(".wa-chip").remove();
  row.append(list);
  // Touch screens: a tap on an audience card plays the hover spring.
  $("head").append(node($, "script", { type: "module", src: `${assetPrefix}js/audience-tap.js?v=${AUDIENCE_TAP_VERSION}` }));
}
export const AUDIENCE_TAP_VERSION = "20261129a";

// Clone the already localized detail nodes in their original document order.
// The plans come first, right under the hero; the audience follows the shared
// benefits; the shop section closes the page after the questions. All three
// wrappers attach only after every guard succeeds.
// Optional feature sections right after the price list, which stays directly
// under the hero (owner request 2026-11-21) (marketing.spotlights in a
// locale's copy): each has its own heading, text, line illustration and a link
// to the feature page. Locales without them keep the page unchanged. All items
// are validated before the page changes.
// A spotlight with a scene shows that line animation (js/line-spotlight.js)
// over the scene's own start frame; the others show their still drawing. An
// item may name its scene ("scene"), so one link target (the sign-in page, for
// example) can carry different art on the Host and Manager pages.
const SPOTLIGHT_ART = { "auto-open": "autoopen-still.svg", "quick-guest-invite": "guest-still.svg", "login": "control-still.svg" };
export const SPOTLIGHT_SCENES = { "auto-open": "building", "quick-guest-invite": "guest", "login": "control" };
// Every scene js/line-spotlight.js can play.
export const SPOTLIGHT_SCENE_NAMES = Object.freeze(["building", "guest", "control", "hostcontrol", "hostbooking", "hoststay", "nosim"]);
export const LINE_SPOTLIGHT_VERSION = "20261122host1";
const spotlightSceneOf = item => item.scene ?? SPOTLIGHT_SCENES[item.page];
function spotlightScene($, { scene, frames, assetPrefix, copy }) {
  const frame = frames?.get?.(scene);
  if (!frame?.start || !frame?.still) throw new Error(`Line scene frames are required for the ${scene} spotlight`);
  if (!["play", "pause"].every(key => typeof copy?.[key] === "string" && copy[key].trim())) throw new Error("Missing localized spotlight controls");
  const picture = node($, "picture", {}, [
    node($, "source", { media: "(prefers-reduced-motion: reduce)", srcset: sceneAssetUrl(assetPrefix, frame.still), type: "image/svg+xml" }),
    node($, "img", { class: "wa-spotlight__frame", src: sceneAssetUrl(assetPrefix, frame.start), alt: "", width: "1600", height: "900", loading: "lazy", decoding: "async" }),
  ]);
  // Pause/resume: shown by the runtime once the scene plays (it needs script).
  const pause = node($, "button", { type: "button", class: "wa-spotlight__pause", "data-scene-pause": "", "data-label-play": copy.play, "data-label-pause": copy.pause,
    "aria-label": copy.pause, title: copy.pause, "aria-pressed": "false", hidden: "" }, copy.pause);
  return node($, "div", { class: "wa-spotlight__art wa-spotlight__scene", "data-line-spotlight": scene, "data-line-spotlight-state": "poster" }, [picture, pause]);
}
export function installSpotlights($, { spotlights, assetPrefix = "", hrefFor, frames, controls }) {
  if (spotlights === undefined) return;
  if (!Array.isArray(spotlights) || !spotlights.length) throw new Error("Spotlights must be a non-empty list");
  for (const item of spotlights) {
    if (item?.scene !== undefined ? !SPOTLIGHT_SCENE_NAMES.includes(item.scene) : !SPOTLIGHT_ART[item?.page]) throw new Error(`Unknown spotlight page or scene: ${item?.page} ${item?.scene ?? ""}`);
    if (typeof item.page !== "string" || !item.page.trim()) throw new Error("Missing spotlight page");
    // A spotlight has either a paragraph (text) or a list of points.
    const hasPoints = Array.isArray(item.points) && item.points.length && item.points.every(point => typeof point === "string" && point.trim());
    for (const key of ["eyebrow", "title", ...(hasPoints ? [] : ["text"]), "link"]) if (typeof item[key] !== "string" || !item[key].trim()) throw new Error(`Missing spotlight ${key} for ${item.page}`);
  }
  const hero = $("section.niche-hero");
  if (hero.length !== 1) throw new Error("Spotlights require one hero section");
  const sections = spotlights.map((item, index) => {
    const id = `wa-spotlight-${index + 1}-title`;
    const copy = node($, "div", { class: "wa-spotlight__copy" }, [
      node($, "span", { class: "wa-eyebrow" }, item.eyebrow),
      node($, "h2", { class: "wa-h2", id }, item.title),
      Array.isArray(item.points) && item.points.length
        ? node($, "ul", { class: "wa-spotlight__points" }, item.points.map(point => node($, "li", { class: "wa-spotlight__point" }, [
          outline($, [["path", { d: "m5 12 5 5L20 7" }]], { width: "18", height: "18", "stroke-width": "2.5", "aria-hidden": "true" }),
          node($, "span", {}, point),
        ])))
        : node($, "p", { class: "wa-lead" }, item.text),
      node($, "a", { class: "wa-spotlight__link", href: hrefFor(item.page) }, item.link),
    ]);
    const scene = spotlightSceneOf(item);
    const art = scene ? spotlightScene($, { scene, frames, assetPrefix, copy: controls })
      : node($, "img", { class: "wa-spotlight__art", src: `${assetPrefix}assets/img/line-hero/${SPOTLIGHT_ART[item.page]}`, alt: "",
        width: "1600", height: "900", loading: "lazy", decoding: "async" });
    return node($, "section", { class: `section wa-spotlight${index % 2 ? " wa-spotlight--reverse" : ""}`, "aria-labelledby": id }, [
      node($, "div", { class: "container" }, [node($, "div", { class: "wa-spotlight__panel" }, [copy, art])]),
    ]);
  });
  // Under the price list when the page has one, otherwise under the hero.
  const pricing = $(".host-marketing-pricing");
  (pricing.length === 1 ? pricing : hero).after(...sections);
  if (spotlights.some(spotlightSceneOf))
    $("head").append(`<script type="module" src="${assetPrefix}js/line-spotlight.js?v=${LINE_SPOTLIGHT_VERSION}"></script>`);
}

export function appendHostMarketingDetails($, { legacyTemplate, shopHref }) {
  if (typeof legacyTemplate !== "function") throw new Error("A localized Host detail document is required");
  if (shopHref !== undefined && (typeof shopHref !== "string" || !shopHref.trim())) throw new Error("The locale shop link must be a path");
  if ($(".host-marketing-details, .host-marketing-pricing").length) throw new Error("Host marketing details are already present");
  const hero = $(".niche-hero"), target = $("#niche-benefits"), questions = $("#niche-faq");
  if (hero.length !== 1) throw new Error("Host details require one shared hero section");
  if (target.length !== 1) throw new Error("Host details require one shared benefits section");
  if (questions.length !== 1) throw new Error("Host details require one shared questions section");
  for (const name of sectionNames) {
    if (legacyTemplate(`section.${name}`).length !== 1) throw new Error(`Host details require one localized .${name} section`);
  }
  const clone = names => legacyTemplate(names.map(name => `section.${name}`).join(", ")).toArray()
    .map(section => legacyTemplate(section).clone());
  const pricing = node($, "div", { class: "wa-page host-marketing-pricing" }, clone(["wa-pricing"]));
  const wrapper = node($, "div", { class: "wa-page host-marketing-details" }, clone(["wa-audience"]));
  const closing = node($, "div", { class: "wa-page host-marketing-closing" }, clone(["wa-shop"]));
  // The link is set on the clone; the localized source document stays untouched.
  if (shopHref) closing.find(".wa-shop__link").attr("href", shopHref);
  hero.after(pricing);
  target.after(wrapper);
  questions.after(closing);
  return wrapper;
}
