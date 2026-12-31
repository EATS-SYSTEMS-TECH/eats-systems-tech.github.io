// The shop prices and order amounts are always in USD. Only display estimates are converted.
// The owner set these prices (2026-12-25). Nothing updates them: change a price
// here and in the backend's shop-prices.js, which values orders with a coupon.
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

/** The price of one unit, or null. Remote support ("-rf") costs the same. */
export const unitPrice = (id) => SHOP_PRICES_USD[id.replace(/-rf$/, "")] ?? null;

/** "$1,049" or, with cents, "$700.20", written the same way in every language. */
export const formatPrice = (dollars) => `$${dollars.toLocaleString("en-US", Number.isInteger(dollars) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** The total of the cart items that have a price, or null when none has one. */
export function totalPrice(items) {
  const priced = items.filter(({ productId }) => unitPrice(productId) !== null);
  return priced.length ? priced.reduce((sum, { productId, quantity }) => sum + unitPrice(productId) * quantity, 0) : null;
}
