import { currencyCopy } from "./shop-currency-copy.js";
import { defaultCurrency, displayPrice, supportedCurrency } from "./shop-money.js";
import { RATE_DATE, SHOP_RATES } from "./shop-rates.js";
import { unitPrice } from "./shop-prices.js?v=20270101usd1";

export const CURRENCY_EVENT = "wifigate:currency-change";
const storageKey = "wifigate_shop_currency";
const language = document.documentElement.lang || "en";
const automatic = defaultCurrency(language);
const copy = currencyCopy(language);
const controls = [];
const prices = document.querySelectorAll("[data-price-product]");

let choice = "auto";
function readChoice() {
  try {
    const code = sessionStorage.getItem(storageKey);
    choice = supportedCurrency(code) ? code : "auto";
  } catch { /* Keep the current page usable with storage disabled. */ }
}
readChoice();
export const shopCurrency = () => choice === "auto" ? automatic : choice;
export const shopPrice = dollars => displayPrice(dollars, shopCurrency());

function paint() {
  for (const { select, code, date } of controls) {
    select.value = choice;
    code.textContent = shopCurrency();
    date.hidden = shopCurrency() === "USD";
  }
  for (const node of prices) {
    const dollars = unitPrice(node.dataset.priceProduct);
    if (dollars !== null) node.textContent = shopPrice(dollars);
  }
}

function changeCurrency(value) {
  choice = supportedCurrency(value) ? value : "auto";
  try {
    if (choice === "auto") sessionStorage.removeItem(storageKey);
    else sessionStorage.setItem(storageKey, choice);
  } catch { /* Memory only. */ }
  paint();
  window.dispatchEvent(new Event(CURRENCY_EVENT));
}

// The select remains the native control, including for keyboard and mobile
// users. Its closed face is compact even when translated names are long.
function chooser() {
  const section = document.createElement("div");
  section.className = "shop-currency";
  const label = document.createElement("label");
  label.className = "shop-currency__label";
  label.append(copy.label);
  const field = document.createElement("span");
  field.className = "shop-currency__field";
  const code = document.createElement("bdi");
  code.dir = "ltr";
  code.setAttribute("aria-hidden", "true");
  const select = document.createElement("select");
  select.dataset.shopCurrency = "";
  select.setAttribute("aria-label", copy.label);
  select.add(new Option(copy.auto + " (" + automatic + ")", "auto"));
  let names;
  try { names = new Intl.DisplayNames(language, { type: "currency" }); } catch { /* ISO codes remain available. */ }
  const codes = new Set(["USD", automatic, "EUR", "GBP", "ILS", ...Object.keys(SHOP_RATES)]);
  for (const currency of codes) {
    if (!supportedCurrency(currency)) continue;
    const name = names?.of(currency);
    select.add(new Option(name && name !== currency ? currency + " — " + name : currency, currency));
  }
  select.addEventListener("change", () => changeCurrency(select.value));
  field.append(code, select);
  label.append(field);

  const note = document.createElement("small");
  note.className = "shop-currency__note";
  const date = document.createElement("span");
  const asOf = new Date(RATE_DATE + "T00:00:00Z");
  date.textContent = copy.rate + " " + asOf.toLocaleDateString(language, { dateStyle: "medium", timeZone: "UTC" });
  note.append(copy.note, date);
  section.append(label, note);
  controls.push({ select, code, date });
  return section;
}

export function mountCurrencyControls(drawer) {
  const toolbar = document.querySelector(".shop-toolbar");
  if (toolbar) toolbar.append(chooser());
  drawer.querySelector(".site-cart__body")?.prepend(chooser());
  paint();
  // A language change or a back/forward navigation may restore an old form
  // value. Restore the explicit choice, or use this page's own default.
  window.addEventListener("pageshow", () => {
    readChoice();
    paint();
    window.dispatchEvent(new Event(CURRENCY_EVENT));
  });
}
