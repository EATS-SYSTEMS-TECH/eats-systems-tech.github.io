import { readFile } from "node:fs/promises";
import { load } from "cheerio";

// The use-case pages as visitors see them: the public shell, its optional
// slots filled with independent examples of every role, in all the sizes,
// directions and states of the original contract.
const template = await readFile(new URL("../templates/niche.template.html", import.meta.url), "utf8");
function fixture() {
  const $ = load(template);
  $("script,link,style").remove();
  $("img").removeAttr("src");
  $("#niche-hero-lead,#niche-highlights").removeAttr("hidden");
  $("#niche-hero-lead").text("A readable entrance\nA second line");
  $("#niche-hero-proof").html('<li class="niche-hero__proof-item">Private access</li><li class="niche-hero__proof-item">One app</li>');
  $("#niche-highlights-list").html(Array.from({length:3}, () => '<article class="niche-highlight"><span class="niche-highlight__icon"><svg><path d="M0 0L1 1"/></svg></span><h3 class="niche-highlight__title">Entrance</h3><p class="niche-highlight__text">Readable supporting text</p><a class="btn niche-highlight__cta" href="#">Details</a></article>').join(""));
  const row = '<li class="bento-visual__row"><span class="bento-visual__avatar">AB</span><span class="bento-visual__name">Guest name</span><span class="bento-visual__detail">Entrance access</span><span class="bento-visual__badge">Allowed</span><time class="bento-visual__time">08:00</time><span class="bento-visual__glyph"><svg/></span><span class="bento-visual__day">Monday</span><span class="bento-visual__track"><span class="bento-visual__span" style="--from:20%;--to:70%"></span></span></li>';
  const card = (kind, index) => `<li class="bento-card bento-card--${kind} ${index===0?'bento-card--with-visual':''}"><div class="bento-card__top"><span class="bento-card__icon"><svg/></span><span class="bento-card__count">0${index+1}</span></div><div class="bento-card__body"><h3 class="bento-card__title">A private entrance</h3><p class="bento-card__text">Supporting readable text in a flexible card.</p><ul class="bento-card__tags"><li class="bento-tag">Private</li></ul></div><div class="bento-visual bento-visual--${['roster','history','invite','schedule'][index%4]}"><div class="bento-visual__bar"><span class="bento-visual__heading">Guest access</span><span class="bento-visual__status">Available</span></div><ul class="bento-visual__rows">${row}</ul></div></li>`;
  $("#niche-benefits-list").html(['lead','feature','third','half','full'].map(card).join(""));
  return $.html();
}

// In the order in which a page loads them.
export const nicheSheets = ["css/fonts.css", "css/styles.css", "css/accessibility.css", "css/niche.css", "css/faq.css"];
export const nicheSelector = "html,body,main,main *";

const widths = [320, 620, 621, 768, 769, 960, 961, 1024, 1025, 1440];
const states = ["default", "scaled", "contrast", "reduced", "primary-hover", "ghost-hover", "pager-hover", "card-hover", "focus", "print", "forced", "bn", "ja", "ar"];
const hover = { "primary-hover": ".niche-hero__btn-primary", "ghost-hover": ".niche-hero__btn-secondary", "pager-hover": ".niche-hero__nav-button", "card-hover": ".bento-card" };
const html = fixture();

// Runs in the page.
function prepare({ direction, state }) {
  const root = document.documentElement;
  root.dir = direction;
  root.lang = ["bn", "ja", "ar"].includes(state) ? state : "en";
  root.className = { scaled: "a11y-text-scaled", contrast: "a11y-high-contrast", reduced: "a11y-reduced-motion" }[state] ?? "";
  root.style.setProperty("--a11y-text-scale", "1.5");
}

export const nicheCases = widths.flatMap(width => ["ltr", "rtl"].flatMap(direction => states.map(state => ({
  name: [width, direction, state].join("/"),
  width, height: 900, state, html, prepare, argument: { direction, state },
  hover: hover[state], focus: state === "focus" ? ".niche-hero__nav-button" : undefined,
}))));
