// The shop's price lists, in whole US dollars and whole Israeli shekels.
// Customers in Israel see the final price in shekels; everyone else sees dollars.
// The owner set these prices (dollars 2026-12-25, shekels 2026-12-29). Nothing
// updates them: change a price in both lists here, and the dollar price also in
// the backend's shop-prices.js, which values orders with a coupon in dollars.
// A product that is not listed has no published price.
export const SHOP_PRICES_USD = Object.freeze({
  "wifigate-private-home": 149,
  "wifigate-stay": 149,
  "wifigate-building-small": 359,
  "wifigate-building": 389,
  "wifigate-building-large": 419,
  "wifigate-sensitive-area-small": 899,
  "wifigate-sensitive-area": 979,
  "wifigate-sensitive-area-large": 1049,
  "wifigate-work-small": 359,
  "wifigate-work": 389,
  "wifigate-work-large": 419,
  "wifigate-all-small": 359,
  "wifigate-999": 389, // WIFIGATE ALL M
  "wifigate-all-large": 419,
  "wifigate-roller-shutter": 199,
});

export const SHOP_PRICES_ILS = Object.freeze({
  "wifigate-private-home": 490,
  "wifigate-stay": 490,
  "wifigate-building-small": 1180,
  "wifigate-building": 1280,
  "wifigate-building-large": 1380,
  "wifigate-sensitive-area-small": 2960,
  "wifigate-sensitive-area": 3220,
  "wifigate-sensitive-area-large": 3450,
  "wifigate-work-small": 1180,
  "wifigate-work": 1280,
  "wifigate-work-large": 1380,
  "wifigate-all-small": 1180,
  "wifigate-999": 1280, // WIFIGATE ALL M
  "wifigate-all-large": 1380,
  "wifigate-roller-shutter": 650,
});

export const CURRENCY_EVENT = "wifigate:currency-change";
const ISRAEL_TIME_ZONES = ["Asia/Jerusalem", "Asia/Tel_Aviv", "Israel"];
let deliveryCountry = null;

/** The currency a page starts with, before any script runs. */
export const pageCurrency = (language) => language === "he" ? "ILS" : "USD";

/**
 * The currency to show: the delivery country decides once it is chosen on the
 * order page. Before that, Hebrew pages and devices on Israel time show
 * shekels. The time zone is only read here; it is never stored or sent.
 */
export function shopCurrency() {
  if (deliveryCountry) return deliveryCountry === "IL" ? "ILS" : "USD";
  if (ISRAEL_TIME_ZONES.includes(Intl.DateTimeFormat().resolvedOptions().timeZone)) return "ILS";
  return pageCurrency(document.documentElement.lang);
}

/** Sets the order's delivery country, or clears it with an empty value. */
export function setDeliveryCountry(code) {
  const before = shopCurrency();
  deliveryCountry = code || null;
  if (shopCurrency() !== before) window.dispatchEvent(new Event(CURRENCY_EVENT));
}

/** The price of one unit, or null. Remote support ("-rf") costs the same. */
export const unitPrice = (id, currency = "USD") =>
  (currency === "ILS" ? SHOP_PRICES_ILS : SHOP_PRICES_USD)[id.replace(/-rf$/, "")] ?? null;

/** "$1,049", "₪1,180" or, with cents, "$700.20", written the same way in every language. */
export const formatPrice = (amount, currency = "USD") => `${currency === "ILS" ? "₪" : "$"}${amount.toLocaleString("en-US", Number.isInteger(amount) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** The total of the cart items that have a price, or null when none has one. */
export function totalPrice(items, currency = "USD") {
  const priced = items.filter(({ productId }) => unitPrice(productId, currency) !== null);
  return priced.length ? priced.reduce((sum, { productId, quantity }) => sum + unitPrice(productId, currency) * quantity, 0) : null;
}

/**
 * A coupon's discount in the currency shown. Coupons are defined and recorded
 * in US cents. In shekels the customer gets the same share of the price off,
 * rounded up to a whole shekel.
 */
export const discountAmount = (items, { subtotalCents, discountCents }, currency) => currency === "ILS"
  ? Math.ceil(totalPrice(items, "ILS") * discountCents / subtotalCents)
  : discountCents / 100;
