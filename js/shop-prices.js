// The shop's price list, in whole US dollars: the only currency shown.
// The owner set the prices in shekels (2026-12-25); they were converted once at
// the Bank of Israel rate of 24 December 2026, 3.309 ILS per dollar, and rounded
// to the nearest dollar. Nothing updates them: change a price here.
// A product that is not listed has no published price.
export const SHOP_PRICES_USD = Object.freeze({
  "wifigate-private-home": 151, // ILS 500
  "wifigate-stay": 151, // ILS 500
  "wifigate-building-small": 363, // ILS 1,200
  "wifigate-building": 393, // ILS 1,300
  "wifigate-building-large": 423, // ILS 1,400
  "wifigate-sensitive-area-small": 907, // ILS 3,000
  "wifigate-sensitive-area": 982, // ILS 3,250
  "wifigate-sensitive-area-large": 1058, // ILS 3,500
  "wifigate-work-small": 363, // ILS 1,200
  "wifigate-work": 393, // ILS 1,300
  "wifigate-work-large": 423, // ILS 1,400
  "wifigate-all-small": 363, // ILS 1,200
  "wifigate-999": 393, // WIFIGATE ALL M, ILS 1,300
  "wifigate-all-large": 423, // ILS 1,400
});

/** The price of one unit, or null. Remote support ("-rf") costs the same. */
export const unitPrice = (id) => SHOP_PRICES_USD[id.replace(/-rf$/, "")] ?? null;

/** "$1,058", written the same way in every language. */
export const formatPrice = (dollars) => `$${dollars.toLocaleString("en-US")}`;

/** The total of the cart items that have a price, or null when none has one. */
export function totalPrice(items) {
  const priced = items.filter(({ productId }) => unitPrice(productId) !== null);
  return priced.length ? priced.reduce((sum, { productId, quantity }) => sum + unitPrice(productId) * quantity, 0) : null;
}
