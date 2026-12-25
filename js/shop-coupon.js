// The coupon code of this visit. An influencer's or salesperson's link carries
// it (?coupon=CODE on any page with the cart) and the order page offers a field
// for it (js/shop-order.js). It is kept for this browser tab only and holds
// just the code; the server decides whether the code is valid.
const KEY = "wifigate_shop_coupon";
let current = null; // Keeps the code usable when storage is disabled.

/** "NOA10" from what was typed or linked, or null when it cannot be a code. */
export function normalizeCoupon(value) {
  const code = String(value ?? "").trim().toUpperCase();
  return /^[A-Z0-9][A-Z0-9-]{2,23}$/.test(code) ? code : null;
}

export function savedCoupon() {
  try { return normalizeCoupon(sessionStorage.getItem(KEY)) ?? current; } catch { return current; }
}

export function saveCoupon(code) {
  current = normalizeCoupon(code);
  try {
    if (current) sessionStorage.setItem(KEY, current);
    else sessionStorage.removeItem(KEY);
  } catch { /* Storage may be disabled. */ }
}

/** Remembers the code of a shared link, also before anything is in the cart. */
export function captureCouponLink() {
  const code = normalizeCoupon(new URLSearchParams(location.search).get("coupon"));
  if (code) saveCoupon(code);
}
