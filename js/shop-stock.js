// Live shop availability from the WIFIGATE API (GET /api/v1/shop/availability).
// Founders set the board inventory on /dashboard/reservations/; the API answers
// only whether each cart product is available and how many may be ordered.
// Until the inventory is configured (or the API cannot be reached) the shop
// keeps the static sold-out flags of js/cart-cookie.js, exactly as before.
import { CART_CATALOG, cartProduct } from "./cart-cookie.js?v=20261225shutter199";
import { firebaseConfig } from "./firebase-config.js";
import { hostApiBaseUrl } from "./host-api-config.js";

export const STOCK_EVENT = "wifigate:stock-change";
const TIMEOUT_MS = 4000;
const REFRESH_MS = 60_000;

let live = null; // { products: { [cartId]: { available, max } } } when configured
// True once the availability endpoint answered 200 on this page (configured or
// not). Until then the backend is not deployed here: checkout stays the plain
// WhatsApp link and records nothing.
let answered = false;
let shippingSupported = false;
let couponSupported = false;
let reviewSupport = false;
let reviewModule = null;
let fetchedAt = 0;
let pending = null;
const justSoldOut = new Set();

function parse(body) {
  if (body?.configured !== true || !body.products || typeof body.products !== "object") return null;
  const products = {};
  for (const { id } of CART_CATALOG) {
    const entry = body.products[id];
    if (!entry || typeof entry.available !== "boolean") continue;
    const max = Number.isInteger(entry.max) ? Math.min(50, Math.max(0, entry.max)) : 0;
    products[id] = { available: entry.available && max > 0, max };
  }
  // Every Sensitive area model runs only on board 16.1, so S and M are in stock
  // only together with L. An answer that offers them without L counts boards
  // they do not run on.
  if (!products["wifigate-sensitive-area-large"]?.available) {
    for (const id of ["wifigate-sensitive-area-small", "wifigate-sensitive-area"]) {
      if (products[id]) products[id] = { available: false, max: 0 };
    }
  }
  return { products };
}

const liveEntry = (id) => live?.products[id];

/** Sold out by live availability when configured, otherwise by the static flag. */
export function isSoldOut(id) {
  const product = cartProduct(id);
  if (!product) return true;
  if (product.kind === "subscription") return false;
  if (justSoldOut.has(id)) return true;
  const entry = liveEntry(id);
  return entry ? !entry.available : Boolean(product.soldOut);
}

/** The most units of a product the cart accepts. */
export function maxQuantity(id) {
  const product = cartProduct(id);
  if (!product) return 0;
  const entry = product.kind === "subscription" ? null : liveEntry(id);
  return entry ? Math.min(product.max, entry.max) : product.max;
}

export const hasLiveStock = () => Boolean(live);

/** Sold out by a live answer of a configured inventory (not by the static flag). */
export function liveSoldOut(id) {
  const entry = liveEntry(id);
  return Boolean(entry && !entry.available);
}

/** Orders are recorded only where the availability endpoint answered 200. */
export const canRecordOrders = () => answered;
// Older servers reject extra order fields, even for an untracked inventory.
export const canRecordShipping = () => shippingSupported;
export const canUseCoupons = () => couponSupported;
export const reviewsAvailable = () => reviewSupport;

// Reuse the product page's stock response. Sites with an older API, the
// catalog and checkout should load neither the review assets nor the feed.
function loadReviews() {
  if (!reviewSupport || reviewModule || typeof document === "undefined") return;
  const detail = document.querySelector(".shop-product-detail");
  if (!detail) return;
  reviewModule = import("./shop-reviews.js?v=reviews1")
    .then(({ mountReviews }) => mountReviews(detail, {
      warmOrderIntegrity,
      integrityHeaders: () => withTimeout(integrityHeaders(), APP_CHECK_TIMEOUT_MS, {}),
    }))
    .catch(() => { reviewModule = null; });
}

function announce() {
  const soldOut = Object.fromEntries(CART_CATALOG.map(({ id }) => [id, isSoldOut(id)]));
  window.dispatchEvent(new CustomEvent(STOCK_EVENT, { detail: { configured: hasLiveStock(), soldOut } }));
}

/**
 * Loads live availability. Returns the snapshot, or null when the inventory is
 * not configured or the API fails (404 before deployment, offline, timeout):
 * callers then keep the static flags.
 */
export function fetchAvailability({ force = false } = {}) {
  if (pending) return pending;
  if (!force && fetchedAt && Date.now() - fetchedAt < REFRESH_MS) return Promise.resolve(live);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  pending = fetch(`${hostApiBaseUrl}/api/v1/shop/availability`, { cache: "no-store", credentials: "omit", signal: controller.signal })
    .then((response) => (response.status === 200 ? response.json() : null))
    .catch(() => null)
    .then((body) => {
      clearTimeout(timer);
      if (typeof body?.configured === "boolean") {
        answered = true;
        shippingSupported = body.shippingVersion === 1;
        couponSupported = body.couponVersion === 1;
        reviewSupport = body.reviewsVersion === 1;
        loadReviews();
      }
      const snapshot = parse(body);
      fetchedAt = Date.now();
      // A failed refresh keeps the last good answer of this page.
      if (snapshot) { live = snapshot; justSoldOut.clear(); }
      announce();
      return snapshot;
    })
    .finally(() => { pending = null; });
  return pending;
}

/** Products the API just refused as sold out, until the next good refresh. */
export function markSoldOut(ids) {
  for (const id of ids) if (cartProduct(id)?.kind === "controller") justSoldOut.add(id);
  announce();
}

// Checkout records the order (POST /api/v1/shop/orders) before WhatsApp opens,
// so the founders see it on /dashboard/reservations/. Anonymous: App Check only.
const FIREBASE_APP = "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
const ORDER_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // Crockford base32
const ORDER_TIMEOUT_MS = 6000;
// A cold start loads Firebase and solves App Check; a warm one reuses the token.
const APP_CHECK_TIMEOUT_MS = 8000;

/** "S" and 11 random Crockford base32 characters. */
export function newOrderId() {
  const bytes = crypto.getRandomValues(new Uint8Array(11));
  return `S${Array.from(bytes, (byte) => ORDER_ALPHABET[byte & 31]).join("")}`;
}

// The shop has no signed-in Firebase app; start the default one for App Check.
// One cached start per page: a failure clears it so the next attempt retries.
let integrity = null;
function startIntegrity() {
  integrity ??= (async () => {
    const [{ getApps, initializeApp }, appCheck] = await Promise.all([import(FIREBASE_APP), import("./site-app-check.js")]);
    if (!getApps().length) initializeApp(firebaseConfig);
    await appCheck.siteIntegrityHeaders();
    return appCheck;
  })().catch(() => { integrity = null; return null; });
  return integrity;
}

/**
 * Starts App Check early (cart opened, item added) so checkout reuses the
 * token. Nothing loads where the order API has not answered.
 */
export function warmOrderIntegrity() {
  if (answered) void startIntegrity();
}

async function integrityHeaders() {
  const appCheck = await startIntegrity();
  if (!appCheck) return {};
  try { return await appCheck.siteIntegrityHeaders(); } catch { return {}; }
}

const withTimeout = (promise, ms, fallback) => Promise.race([promise, new Promise((resolve) => setTimeout(resolve, ms, fallback))]);

const couponRefused = (response, body) => response.status === 404 && body?.error?.code === "COUPON_NOT_FOUND";

/**
 * Validate a single code, including its validity window, on the server. Older
 * servers support percentages only. Never interpret a malformed price as zero.
 */
export async function checkCoupon(code) {
  try {
    const headers = { "Content-Type": "application/json", ...(await withTimeout(integrityHeaders(), APP_CHECK_TIMEOUT_MS, {})) };
    const response = await fetch(`${hostApiBaseUrl}/api/v1/shop/coupon`, {
      method: "POST", headers, credentials: "omit", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(ORDER_TIMEOUT_MS),
      body: JSON.stringify({ code }),
    });
    const body = await response.json().catch(() => null);
    const { discountPercent, discountAmountCents = 0 } = body?.coupon ?? {};
    if (response.status === 200 && body?.coupon?.code === code &&
        Number.isInteger(discountPercent) && discountPercent >= 0 && discountPercent <= 100 &&
        Number.isSafeInteger(discountAmountCents) && discountAmountCents >= 0 &&
        !(discountPercent && discountAmountCents)) {
      return { coupon: { code, discountPercent, discountAmountCents } };
    }
    return couponRefused(response, body) ? { invalid: true } : {};
  } catch {
    return {};
  }
}

/**
 * Returns { order } when the API recorded the order, { soldOut: [cartIds] } when
 * it refused items as out of stock, { couponRefused: true } when the coupon is
 * not valid, and {} for any other outcome (the API not deployed, App Check
 * refused, offline). Shipments require confirmation.
 */
export async function recordShopOrder({ orderId, items, language, shipping, coupon }) {
  if (!answered || (shipping && !shippingSupported)) return {};
  const controller = new AbortController();
  let timer;
  const lang = String(language || "").toLowerCase();
  try {
    const headers = { "Content-Type": "application/json", ...(await withTimeout(integrityHeaders(), APP_CHECK_TIMEOUT_MS, {})) };
    // The request gets its own time once the App Check token is ready.
    timer = setTimeout(() => controller.abort(), ORDER_TIMEOUT_MS);
    const response = await fetch(`${hostApiBaseUrl}/api/v1/shop/orders`, {
      method: "POST", headers, credentials: "omit", cache: "no-store", redirect: "error", signal: controller.signal,
      body: JSON.stringify({ orderId, items, language: /^[a-z]{2,3}(-[a-z0-9]{2,8})?$/.test(lang) ? lang : "en", shipping, ...(coupon && couponSupported ? { coupon } : {}) }),
    });
    const body = await response.json().catch(() => null);
    if ((response.status === 201 || response.status === 200) && body?.order?.id === orderId) return { order: body.order };
    if (response.status === 409 && body?.error?.code === "OUT_OF_STOCK") {
      const products = body.error.details?.products;
      return { soldOut: Array.isArray(products) ? products.filter((id) => cartProduct(id)) : [] };
    }
    return couponRefused(response, body) ? { couponRefused: true } : {};
  } catch {
    return {};
  } finally {
    clearTimeout(timer);
  }
}
